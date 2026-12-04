# Performance: Diagnosing, Fixing & Testing

How to make this app fast and **prove** it. Distilled from a June 2026 perf pass
that took beta from a 10× CPU-oversubscribed box (home TTFB 2.1s, movie page 10.4s,
search hanging) to home ~0.6s / movie ~1s / search ~150ms.

## Golden rule: measure first, on beta, with real numbers

Never guess. The code path is usually fast (a Postgres query is ~90ms); slowness
is almost always **CPU contention** on the shared box, a **blocking call on the
render path**, or a **missing index**. Distinguish them before fixing.

### Measure server render time (TTFB / streamed response)
Playwright from the **project dir** (so `@playwright/test` resolves), headless:
```js
import { chromium } from '@playwright/test';
const p = await (await chromium.launch()).newPage();
await p.goto(url, { waitUntil: 'domcontentloaded' });
const n = await p.evaluate(() => { const x = performance.getEntriesByType('navigation')[0];
  return { ttfb: Math.round(x.responseStart - x.requestStart), resp: Math.round(x.responseEnd - x.requestStart) }; });
```
- `ttfb` = server time to first byte (shell). `resp` = full streamed response (incl. Suspense content). For a streaming page a fast `ttfb` + slow `resp` means a slow Suspense boundary, not slow TTFB.
- Compare beta vs the legacy site (`themoviebrowser.com`) for a baseline.

### Measure a server action's real latency (ground truth)
Capture the POST to the page route (server actions POST to the current URL with a
`next-action` header — there is **no `/api/...` request**, which is why "no search
API call" is expected, not a bug):
```js
p.on('requestfinished', r => { if (r.method()==='POST' && new URL(r.url()).pathname==='/') {
  const t = r.timing(); console.log(r.headers()['next-action']?.slice(0,8), Math.round(t.responseEnd - t.requestStart)); } });
```
If the DB query is 90ms but the POST is 1–4s, it's **server CPU contention**, not the query.

### Measure the box itself (SSH)
```
ssh -i movie-browser-ec2-key.pem -o StrictHostKeyChecking=no ubuntu@16.112.156.196 \
  'uptime; top -bn1 | grep "%Cpu"; ps aux --sort=-%cpu | head -6'
```
- `%Cpu(s) ... 0.0 id` = CPU-saturated. High `wa` = disk I/O bound. Load avg ≫ vCPU count = oversubscribed (beta = **2 vCPUs**).
- Beta shares 2 cores across Postgres + ClickHouse + Next (PM2) + background enrichment. CPU is the scarce resource.
- **CPU-CREDIT THROTTLE (the `t4g` trap — diagnosed Jun 19 2026).** RESOLVED 2026-06-19:
  the box was **migrated to `m8g.large` (Graviton4, non-burstable)**, so this credit-throttle
  trap NO LONGER APPLIES (m-class has no CPU credits — full sustained 2-core clock). Kept here
  as diagnostic history + because it recurs on any future burstable box. The box is still **2
  vCPU**, so genuine CPU *contention* (PG+CH+Next sharing 2 cores) can still occur — but it now
  shows as real ~100%×2 saturation, not credit-capped starvation. (When it WAS a)
  `t4g.large` **burstable** instance: signature was **high load avg (10-15) but total
  `%Cpu` well under 100%×nCPU** (e.g. ~40% used at load 13) — processes are starving
  (huge run queue) yet capped at the **baseline** (~40% for t4g.large). That means the
  box has **burned its CPU credits and is throttled to baseline**, NOT that traffic is
  high. Confirm traffic is actually low first: `analytics.page_views GROUP BY is_bot` for
  the last 15 min — Jun 19 it was ~100-200 req/min, ~93% human (NOT a crawler herd), yet
  the throttled box still spiralled (cold-cache renders queue → 100+ origin connections →
  timeouts). **Don't chase bots or "load" — the box can't get CPU.** INSTANT FIX:
  `aws ec2 modify-instance-credit-specification --cpu-credits unlimited` (no downtime,
  self-limiting ~$tens/mo cap, reversible). DURABLE FIX: move to a non-burstable
  `m7g.large` (+ Savings Plan). Credits get burned by incident days (image-cache outage +
  multiple deploys on Jun 19 drained them). CloudWatch `CPUCreditBalance` ~0 confirms.
- **A hung origin defeats CloudFront `stale-if-error`.** `stale-if-error` only serves
  stale on a **5xx**; a saturated Next that HANGS (no response) makes CloudFront wait its
  origin-read-timeout and return nothing useful — so previously-cached pages still fail
  for users during a CPU-throttle/saturation event. Reason CF can't save you when the box
  is throttled, not just when it 5xxes.

### Playwright measurement gotchas (these burned hours)
- Run the script from `/Users/chaitanya/dev/movie-browser` (not `/tmp`) or `@playwright/test` won't resolve. The `clickhouse/...` and chromium images are already pulled locally.
- **`src/proxy.ts` 429s headless Chromium — including against local dev.** Headless
  Chrome sends `sec-ch-ua: "HeadlessChrome"`, which the scraper shed blocks, so pages
  render empty (no nav, no AI floaty) with a 429 console error. Spoof a real Chrome
  `userAgent` AND clean `sec-ch-ua`/`sec-ch-ua-mobile`/`sec-ch-ua-platform` hints.
  **GOTCHA (Jun 2026): `newContext({ extraHTTPHeaders })` is NOT enough** — Chromium's
  own high-entropy client hints still leak the HeadlessChrome brand past it and the
  document itself 429s (blank white page, `body.innerText` empty, `[role=progressbar]`
  absent — even though the same URL `curl`s 200 with full HTML). Force the headers on
  EVERY request via `page.route('**/*', r => r.continue({ headers: { ...r.request().headers(),
  'sec-ch-ua': '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
  'sec-ch-ua-mobile': '?0', 'sec-ch-ua-platform': '"macOS"', 'user-agent': UA } }))`.
  Verify you got past it: `detectBotFromRequest(ua, secChUa)` returns `isBot:false` and
  the nav `response.status()` is 200, not 429.
- **The PWA Service Worker breaks cross-origin image loads in headless Chromium.** Verifying TMDB-served imagery (`image.tmdb.org`, e.g. the `MediaImagePicker` grid) rendered every tile black with `net::ERR_FAILED` and NO CSP console message — yet a blank page loaded the identical URL fine and the app's CSP `img-src` allowed the host. Cause: the Serwist SW (registered on the app, absent on `about:blank`) intercepting cross-origin requests in headless. Fix: `browser.newContext({ serviceWorkers: "block" })`. Real browsers are unaffected (the whole app renders TMDB images through that SW). Note `next/image` is lazy, so the `naturalWidth>0` count tops out at the visible rows (~85 of 228) — that's loaded, not broken.
- The search dialog's "Search all for X" is an **always-present `cmdk-item`** — don't treat `items>=1` as "results loaded"; wait for a `[cmdk-group-heading]` (Movies/Series/Results).
- Results from a **previous query persist** while a new one loads → open a fresh dialog per query, or you'll measure stale state.
- Per-keystroke typing fires many debounced actions that queue; use `fill()` for a single clean action when measuring server time.
- **A hydration warning seen within ~60s of a dev recompile/HMR (file edit, `git checkout` under the running server, `pm2 restart`) is NOT evidence of a bug** (Oct 10 2026). The `/u/cinephile_ada` taste-chip `aria-controls` "mismatch" reproduced 1/54 loads ONLY while editing a Providers file under `next dev`, 0/50+ in steady dev, and 0/70 under `next start` (checked by opening the Popover and comparing the trigger's `aria-controls` to the content `id`, because React prod never logs attribute mismatches). Re-test on a quiet dev server, then a prod build, before debugging.

## High-impact fixes (in rough ROI order)

1. **ISR-cache user-agnostic pages — the FULL recipe (every item is load-bearing;
   June 2026: each one was independently missing and each alone kept ISR dead).**
   Detail pages (`movie`/`series`/`person`) are user-agnostic (user state hydrates
   client-side; ratings stream via SSE), so they're ISR-cacheable. ALL of:
   1. `export const revalidate = 3600` (movie/series) / `86400` (person).
   2. **`export async function generateStaticParams() { return []; }` — REQUIRED.**
      A dynamic route WITHOUT generateStaticParams is rendered per-request no
      matter what `revalidate` says (it won't appear in
      `.next/prerender-manifest.json` `dynamicRoutes`, and no route-cache entries
      are ever written). Empty array = prerender nothing, cache on demand.
      **Never pair a non-empty list with `dynamicParams = false`** (fallback
      off). `cache-handler.cjs` keeps entries in `bounded-isr/{BUILD_ID}` and
      never holds the build's prerendered HTML, so the first request is a cache
      miss, and on a fallback-off route a miss is a 404. Dec 4 2026: all four
      `/library/<section>` pages 404'd at the origin while
      `prerender-manifest.json` listed every one. Return `[]` and `notFound()`
      unknown params in the page instead.
   3. **No dynamic APIs anywhere in the render tree** — page, layout, AND every
      server function the render calls. Burned us thrice: `<ServerPageTracker />`
      awaiting `headers()` in `app/layout.tsx` (tracking now lives in
      `src/proxy.ts`); `await searchParams` for the `__e2e_error` E2E hook (now
      gated behind `NODE_ENV !== "production"`); `getCountryCode()` (→ `headers()`)
      inside hydration/actions (render paths use `SSR_RENDER_COUNTRY = "IN"`;
      clients correct via `/api/geo` + watch-providers API).
   4. **No explicit `cache: "no-store"` on fetches in the render path.** Next 15+
      default fetch is already uncached but route-static; an EXPLICIT no-store
      additionally opts the route out (tmdb.ts had one "to avoid double caching").
   - **Status codes: resolved in the PROXY since Jun 11 2026** (movie/series).
     A route with `loading.tsx` streams a 200 before `generateMetadata` can
     throw — tested: `htmlLimitedBots: /.*/` does NOT change that (garbage ID
     returned 200 with skeleton markup). So 404/308 live pre-render in
     `src/proxy.ts` via `src/server/proxy/media-resolver.ts`: in-process LRU
     (100k ids → canonical slug or NOT_FOUND sentinel, negatives cached) →
     indexed PG PK lookup → 2s-capped TMDB existence check (new releases not
     yet in PG) → fail OPEN on any error. 404s rewrite to
     `src/app/media-not-found/page.tsx` (loading-less route that `notFound()`s
     pre-flush). This makes `loading.tsx` on movie/series SAFE (instant nav
     skeletons) — but do NOT add `loading.tsx` to any other status-throwing
     route (person) without the same proxy authority. The pages keep their
     `generateMetadata` throws as nearly-dead fallbacks for proxy-bypassing
     requests. Two middleware gotchas (each cost a build cycle): a RELATIVE
     `Location` header from the proxy throws `ERR_INVALID_URL` → 500 (Next
     requires absolute), and `req.nextUrl.origin` reflects the server's
     internal address, not the request (`-p 3111` reported `localhost:3000`)
     — build redirect origins from `X-Forwarded-Proto`/`Host` headers.
   - **Verify after deploy:** repeat `curl` of the same detail URL must drop to
     ~ms; route-cache files appear under `.next/server/app/movie/<id>/...html`;
     `curl -o /dev/null -w '%{http_code}'` on a garbage ID = 404, wrong slug = 308.
   - **Verify locally before pushing:** `lsof -ti :3111` first — a half-killed
     old `next-server` (pkill pattern "next start" does NOT match it) serves
     stale code and silently invalidates the whole test matrix.
   - **ISR disk cache: bounded by `cache-handler.cjs` since Jun 11 2026** (LRU
     at write time, `BOUNDED_CACHE_MB` — **raised 4000→25000 (25GB) on Jun 20 2026**,
     set in the box `.env.local`; stored in `.next/cache/bounded-isr/{BUILD_ID}`,
     7 unit tests in `src/lib/cache-handler.test.ts`). Background: Next's
     DEFAULT cache never evicts by size — Jun 10 it grew to **41GB** under bot
     crawl, disk hit ENOSPC, next-server SIGABRT'd, prod flapped for hours.
   - **CACHE-CAP TOO SMALL → THRASH → CPU saturation (Jun 20 2026 incident).**
     The 4GB cap was too small for the ~800k catalog's working set. The cache
     filled to 4GB, then **thrashed**: every cold page evicted one that got
     re-requested → re-rendered → evicted, forever. So the 2 cores did constant
     cold re-renders of pages that should've been cache hits. Trigger: origin-
     reaching renders rose (bot→human traffic-mix flip ~tripled real renders;
     bots get 429'd cheaply at the proxy, humans get full SSR). Signature that
     distinguishes it from a crawler herd or a code regression: **flat total
     req/min but CPU jumps 30%→80%+ and HOLDS** (doesn't recover like a deploy
     cold-window); `next` (Node/SSR) is the CPU hog while **postgres/pgvector
     stays low (~5%)** — so it's NOT the vector-similarity queries, it's React
     SSR of cold detail pages; the ISR `bounded-isr` dir sits pinned at the cap.
     **FIX: raise `BOUNDED_CACHE_MB`** so the working set fits (disk permitting —
     it's on the 120GB root, ~62GB free). Verified: load 4+→0.36, CPU 82%→28% at
     identical traffic, instantly. NOT caused by deploys (the BUILD_ID namespace
     reset is a separate, recoverable cold-window), NOT CloudFront (we don't
     invalidate on deploy), NOT orphan procs (clean tree). Per-cold-render cost is
     dominated by Node SSR + `getSimilarItems`' 2 TMDB calls (already cached +
     Suspense-wrapped, so only a cold-cache transient) — maximizing cache HIT rate
     is the lever, not micro-opting the render.
     The handler MUST ship in the deploy tar (next.config references it at
     runtime; missing file = 500 on every request — burned us once).
     Backstops: deploy preflight refuses <2GB free disk. **`isr-cache-prune` is
     NOT a backstop for the bounded cache — CORRECTED Aug 17 2026.** The job scans
     `.next/server/app/{movie,series,person}` (Next's DEFAULT ISR location) and
     `.next/cache/images`, but since `cache-handler.cjs` took over, route-cache
     entries land in `.next/cache/bounded-isr/{BUILD_ID}` instead — which the job
     never looks at. Measured on prod: it logs `isr: 0 files, 0.00GB (budget
     4.9GB) — under budget` every 6h while 13GB / 171,120 entries sit in
     `bounded-isr`. So the handler's own write-time LRU (`BOUNDED_CACHE_MB`, 25000
     on the box `.env.local`) is the ONLY thing bounding the ISR tier — there is no
     second line of defence, and `ISR_CACHE_BUDGET_MB` (5000) is unrelated to and
     out of sync with it. The job's own header comment admits this; CLAUDE.md's PM2
     table is accurate about the path (it says `server/app`) — it is this file that
     was wrong. If you want a real backstop, point the job at `bounded-isr` and
     match its budget to `BOUNDED_CACHE_MB`. **DONE Nov 16 2026:** the job now targets
     `.next/cache/bounded-isr` (`*.json`) with budget `BOUNDED_CACHE_MB`, but the 6-hourly
     run only WALKS it when free disk < `PRUNE_MIN_FREE_MB` (4000) — the handler bounds
     itself, and stat-ing ~170k files every 6h on an IO-bound 2-vCPU box is waste.
     disk-guard.sh and the deploy preflight pass `ISR_CACHE_BUDGET_MB`, which always
     walks (`isrPrunePlan`, tested).
     Diagnosis signature for disk-full: load ≫ vCPUs at mid
     CPU%, `pm2 logs` ENOSPC, `df -h` 100%. `pm2 flush` buys ~1GB instantly.
     **Disk-full aftermath checklist (each bit us on Jun 10):** (1) ClickHouse's
     log file breaks → infinite "Cannot log message / File access error" storm
     → dockerd+CH burn ~1.7 cores shoveling json logs (48MB/min rotation) —
     `docker restart analytics-clickhouse` fixes it; (2) a half-killed
     next-server can squat port 3002 → PM2 crash-loops on EADDRINUSE —
     `sudo fuser -k 3002/tcp`; (3) a deploy whose scp/tar failed mid-way leaves
     `.next` corrupt — redeploy, don't debug it.
   - **MEASURE THRASH DIRECTLY — one command, no guessing (Aug 3 2026).** Compare
     files written recently against the total in the live namespace:
     ```
     cd .next/cache/bounded-isr/<BUILD_ID>
     find . -type f | wc -l              # total entries
     find . -type f -mmin -60 | wc -l    # rewritten in the last hour
     ```
     322,643 total with **32,585 in the last hour** = ~10%/hour turnover, and at
     the cap every write evicts something → essentially every request is a miss
     that renders AND evicts a page someone else wanted. Also check
     `du -sh */` in `bounded-isr/`: there should be exactly ONE BUILD_ID dir
     (stale namespaces ARE pruned — verified; don't chase that).
   - **Before raising the cap, ask WHAT is filling it.** In the Aug 3 incident the
     answer was ~1.2M near-empty `/discussions` + `/discuss/sXeY` shells (one per
     title, one per episode, **1 published comment site-wide**) making up **29% of
     all origin-reaching requests and 41% of Googlebot's crawl**. The cap was not
     the bug; the crawl surface was. Raising the cap would have bought a bigger
     cache of worthless pages. See `seo-search-console.md`.
   - **A `noindex` page still costs a full crawl + render + cache write.** Google
     must fetch a page to see `noindex`. To stop the CPU cost you need
     `robots.txt Disallow`; use `noindex` for index hygiene and `Disallow` for
     crawl budget. They are different tools — the Aug 3 fix shipped both.
   - **CPU at 95% with 0% idle right after a deploy is the COLD WINDOW, not a
     regression.** A deploy mints a new BUILD_ID → empty ISR namespace → every
     request is a cold render. Measured recovery: load 4.42→1.44 and idle
     0%→48% in ~6 minutes as entries grew 4.6k→9.5k. Watch it warm before
     diagnosing anything; and don't stack deploys while investigating perf.
1b. **THE THIRD UNBOUNDED CACHE: the L2 file cache `.cache/` hit 44GB because its
   janitor was never started (found Aug 18 2026).** This site has now had the same
   outage-shaped bug three times — Jun 10 unbounded ISR cache (41GB → ENOSPC →
   SIGABRT loop), Jun 19 unbounded `.next/cache/images` optimizer cache (→ disk full
   → PM2 daemon died), and this one. **Whenever you add a disk cache, the eviction
   path needs a TEST, not just an implementation.**
   - `src/lib/cache-service.ts` always had the right code: `cleanupExpiredCache()`
     (TTL sweep), `enforceNamespaceSizeLimits()` (per-namespace LRU by mtime), and
     `startCacheJanitor()` running both hourly. Budgets are sane and total ~2.8GB
     (movie 800MB, person 500MB, series 500MB, discover 300MB, 200MB default).
   - **But the ONLY caller lived in `src/instrumentation.node.ts`, and Next has no
     such convention.** Next auto-loads exactly ONE server instrumentation module,
     `instrumentation.ts` (root or `src/`), and calls its `register()`. The `.node.ts`
     sibling — whose own header comment claimed "the `.node.ts` suffix ensures this
     is ONLY loaded in Node.js runtime" — was dead from the day
     `src/instrumentation.ts` was added (Jun 19) for the dev undici patch. Silently
     lost with it: the L2 janitor, L2→L1 cache warming, and `dns.setDefaultResultOrder("ipv4first")`.
   - **How to prove a startup hook is dead in 10 seconds:** grep pm2 logs for a
     module-level `console.log` from it. `[startup] DNS resolver set to IPv4 first`
     appeared **0 times in 6,000 lines**. Do this before believing any "runs on boot"
     comment — it is invisible to typecheck, lint, and every unit test.
   - FIXED: janitor moved into `src/instrumentation.ts` `register()` behind only a
     `NEXT_RUNTIME === "nodejs"` guard, and pinned by `src/instrumentation.test.ts`
     (5 tests, incl. "starts IN PRODUCTION" and "no second instrumentation file
     exists"). **The pre-existing `NODE_ENV === "production"` early-return in that
     file is the trap** — anything appended after it silently never runs in prod.
   - **`warmCache`/`warmL1FromL2` is deliberately NOT re-wired.** It `readdirSync` +
     `readFileSync` + `JSON.parse`es EVERY file in a namespace; against a cache
     holding millions of files that stalls or OOMs the 2-vCPU box at boot. Bound it
     before reusing.
   - **THE FOLLOW-ON OUTAGE — wiring up a never-run maintenance job is a BEHAVIOR
     CHANGE, not a config fix (Aug 18 2026, ~15 min of 502s, self-inflicted).**
     Starting the janitor was correct; the sweeps themselves had never executed at
     production scale and were **fully synchronous** (`readdirSync` +
     `readFileSync` + `JSON.parse` + `statSync` + `unlinkSync` over every file in
     every namespace). On a `.cache/` of ~700k files the first sweep **blocked
     Node's event loop** and prod 502'd on every cache-MISS path. The edge-cached
     homepage kept returning 200, so it presented as a *partial* outage — that is
     the tell that the origin, not the CDN, is wedged.
     **Diagnostic signature of a blocked event loop (vs a crash or CPU
     saturation):** the process is alive and `ss -ltnp` shows it still LISTENING on
     its port, but `curl localhost:<port>` returns nothing; `ps -o stat,wchan`
     shows **`STAT=Dl`** and **`WCHAN=folio_wait_bit_commo`**; `top` shows **0.0%
     us with high `wa`** (no CPU work at all — the giveaway; CPU saturation would
     show high `us`). PM2 reports it `online`, and there is nothing in the error
     log.
     **Fastest recovery for a too-large cache dir is `mv`, not delete.** Renaming a
     directory aside and recreating it empty is O(1); `rm -rf`/`find -delete`
     fights the wedged process for the same saturated disk. `mv .cache/<ns>
     /home/ubuntu/cache-trash-$(date +%s)/<ns> && mkdir .cache/<ns>` per namespace,
     then restart, then delete the trash dir later at leisure. A blocked sweep also
     unblocks fast afterwards because its remaining `stat`/`read` calls now hit
     ENOENT (which the code catches).
     **The fix** (see `cache-service.ts`): async `fs/promises` + yield to the loop
     every `SWEEP_BATCH` (200) files; cap the content-reading half
     (`EXPIRY_SCAN_CAP_PER_NAMESPACE`, 4000/sweep) since `enforceNamespaceSizeLimits`
     (stat-only) is the real disk bound; a `sweepInFlight` guard because a sweep can
     outlast the hourly interval. Pinned by `cache-service-janitor.test.ts`, which
     counts event-loop turns granted DURING a sweep — **verified to FAIL (4 of 5)
     against the old synchronous code**, which is the bar any "does it block?" test
     has to clear.
     **Generalisable rule: before enabling any dormant periodic job, read its inner
     loop for `*Sync` fs calls and multiply by the real file/row count.** Dormant
     code has never been load-tested by definition, and the blast radius here was
     the whole origin.
   - **MEASURED rates, so you can size the urgency (Aug 18 2026).** `.cache` grows
     **~90 MB/hour = ~2.1GB/day** (movie 44 + person 33 + series 10 + discover 1
     MB/h). The one-off prune below reclaimed **36GB in ~25 min** (movie 16.4G,
     person 10.0G, discover 5.3G, series 3.3G, youtube 0.9G) taking the disk
     **87% -> 57%** (16GB -> 51GB free). An age-based prune does NOT reach the size
     budgets — afterwards `.cache` was still 8.7G (person 5.0G vs a 500MB budget,
     movie 2.6G vs 800MB) because everything remaining was inside its TTL. Only
     `enforceNamespaceSizeLimits` (i.e. the janitor) gets you to ~2.8GB.
   - **DON'T mis-attribute a disk climb to `.cache`: `bounded-isr` filling toward its
     cap looks identical and is far faster.** On the same day the disk went 78% ->
     87% and it was NOT `.cache` (2.1GB/day) — `bounded-isr` nearly doubled
     13.6G -> **24G** (171,120 -> 317,333 entries) growing into its 25GB
     `BOUNDED_CACHE_MB` ceiling, which is by-design and self-limiting. Always `du`
     BOTH directories before blaming either. Being at the cap again is worth
     watching (14,184 rewrites/hour = 4.5%/hour, vs the ~10%/hour that marked the
     Aug 3 thrash) but was not pathological here: 85.7% idle, SSR 0.07s.
   - Manual reclaim (safe — it is a read-through cache, so a miss just refetches):
     `nice -n 19 ionice -c3 find .cache/<ns> -maxdepth 1 -type f -mtime +N -delete`
     per namespace, thresholds beyond each TTL+grace (movie/series L2 TTL is only
     **2h**, discover 8h, person 4d, youtube-channels 54h). Use streaming `-delete`,
     never `find -printf | sort` — the latter got OOM-killed (exit 137) on this
     directory. Watch `df`, not directory-entry sizes: **ext4 never shrinks a
     directory inode after unlink**, so `ls -la` keeps showing a 181MB dirent for
     `.cache/movie` long after it is empty. Expect heavy `wa` (66% iowait, load ~5)
     while it runs; measured no user impact (Cloudflare 200s at 0.25s, origin SSR
     0.06-1.08s) because the edge absorbs reads.

2. **Never block the render path on a scrape/LLM/Lambda.** Detail-page hydration returns PG/TMDB immediately and refreshes ratings in a **deduped background task**; the SSE enrich endpoint streams them in. See `.claude/rules/postgres-hydration.md`. A synchronous Lambda scrape added seconds per first/stale visit.
3. **Cap ClickHouse CPU** (it ate 1.5 of 2 cores). `docker-compose.yml`: `cpus: "0.9"` + low `cpu_shares`, and `concurrent_threads_soft_limit_num` in `analytics/clickhouse/config/config.xml`. **GOTCHA:** do NOT set `background_pool_size` low — `background_pool_size * background_merges_mutations_concurrency_ratio` must be ≥ `number_of_free_entries_in_pool_to_execute_mutation` (default 20) or ClickHouse exits 36 in a crash loop. **Always validate CH config in a throwaway local container before deploying** (see Testing below). A mounted `config.d` edit does NOT recreate the container — but DON'T force-recreate every deploy either (re-merging the part backlog spikes CPU for minutes; recreate once, manually, when config changes).
4. **ClickHouse system logs are disabled — keep them that way.** June 2026: the
   `system.*` introspection logs (never TTL'd by default) silently grew to **22.5GB
   (trace_log alone 18GB) vs ~130MB of real analytics data**. Their background merges
   couldn't fit the memory cap → cgroup OOM-kill **crash loop for 9 days** (387 kernel
   kills, "Up N seconds" forever, admin dashboard down, ~1 core burned). All
   `<X_log remove="1"/>` entries now in `analytics/clickhouse/config/config.xml`; also
   `max_server_memory_usage` = 2.2GB because CH's tracker under-counts RSS by ~0.5GB
   (allocator/thread stacks) and must stay below the 3GB Docker `mem_limit` or the
   kernel kills it instead of queries failing gracefully. If a log table is ever
   re-enabled for debugging, give it a `<ttl>` and re-disable after. Diagnosis
   signature: `dmesg | grep "Killed process"` + err.log `MEMORY_LIMIT_EXCEEDED` inside
   `MergeTask::execute` naming `system.*` parts. Safe cleanup with server stopped:
   delete the `store/<uuid>` target of `data/system/<table>` symlink + the symlink +
   `metadata/system/<table>.sql` (system logs hold no app data).
5. **Every FK with `onDelete: Cascade` needs an index on the referencing column.**
   June 2026: `images.season_id`/`images.episode_id` had no index, so each cascaded
   row from `DELETE FROM seasons WHERE series_id=$1` (series re-hydration) seq-scanned
   the bloated 600MB images table → **42-minute DELETEs** at 30% CPU, all day, every
   day (a top-2 driver of the box's chronic 100% CPU + ~$45/mo t4g surplus credits).
   With indexes: worst series (21k episodes) deletes in 2.7s. Audit query: see the FK
   `has_leading_index` query pattern (pg_constraint × pg_index). Known remaining
   unindexed FKs (acceptable — only hit on rare `series` row deletes, not hydration):
   `watchlist/user_ratings/recent_items/continue_watching.series_id`.
6. **Hydration delete+reinsert churn bloats PG and starves autovacuum.** Upserts
   rewrite all child rows (credits/images/watch_options/episodes…) on every freshness
   refresh; at crawler scale this produced 387k deletes on an 8k-row table,
   `autovacuum_count=0` (never completed), and 5GB/2.9GB tables holding ~50MB of live
   data. If bloat reappears (`n_dead_tup ≫ n_live_tup`, table size ≫ live rows):
   manual `VACUUM (ANALYZE)` with `SET vacuum_cost_delay=0`. Durable fix (open, see
   memory): diff-based upserts instead of delete+reinsert.
7. **Parallelize independent server fetches.** A page that does `await getA(); await Promise.all([getB, getC])` where B/C don't need A should start B/C as in-flight promises before awaiting A.
8. **Search/trigram specifics** — see `.claude/rules/search-system.md`. Trigram indexes MUST live in `prisma/schema.prisma` (`@@index(type: Gin, ops: raw("gin_trgm_ops"))`) or `prisma db push` drops them as drift. Trigram is pathological for common multi-word queries ("the matrix" → 9s); use FTS (`to_tsvector`) for those, trigram only as a typo fallback. Enforce a 0.3 `%` threshold floor on the large (movies/persons) tables.

9. **PM2 cron jobs: guard, nice, schedule, and threshold writes.** `pm2 start`
   (= every deploy) runs `cron_restart` jobs ONCE immediately — both heavy jobs
   used to launch at peak and 502 the box (GA day). Scripts now exit unless
   `getUTCHours() === CRON_HOUR_UTC` (`FORCE_RUN=1` to override); jobs run under
   `nice -n 19` at 21:00/22:00 UTC. **Why a "simple popularity upsert" pegged
   the CPU:** popularity is an indexed(desc) column on wide rows, and TMDB
   re-jitters the float daily for ~every title — exact-equality diffing rewrote
   the whole 807k-row table nightly (MVCC row copy + index churn + WAL per
   row). Fixed with a significance threshold (skip < max(0.05, 5%)), 3-decimal
   rounding, 250ms inter-batch pauses, and streaming the export parse (was
   3.7GB RSS buffering the decompressed dump).
10. **Scraper fleet = the load, not the users.** Post-GA, ~87% of requests were
   two scraper classes (ClickHouse: `missing_client_hints` + `stale_chrome`,
   ~7k req/10min vs ~650 human). `src/proxy.ts` 429s them pre-render (plus
   webdriver/headless hints and `Accept: text/markdown` LLM scrapers). When the
   box melts under "organic" traffic, FIRST check
   `page_views GROUP BY bot_type` for the last 10 min. NOTE (re-corrected Jun
   12): since BUILD_ID namespacing in `cache-handler.cjs`, every deploy DOES
   start with an empty ISR namespace (the un-namespaced cache had served
   stale-build HTML across deploys — chunk-ref 404s + it kept the Jun 12
   broken-hydration HTML alive after the fix shipped). The deploy cold window
   is absorbed by CloudFront (edge cache + stale-if-error + Origin Shield
   collapsing), so this is safe — but it makes "don't hammer prod right after
   a deploy" matter more.
11. **Don't run parallel Playwright audits against prod.** Jun 10 2026: four
   concurrent visual-audit agents scroll-loading ~80 pages (incl. uncached sparse
   titles and garbage IDs → cold renders + enrichment triggers) on top of the
   crawler baseline tipped the 2-vCPU box into timeouts (monitor DOWN ~1 min,
   self-recovered). Sequence audit agents or point them at a local `next start`
   build; reserve prod for single-page spot checks. Same incident's traffic mix:
   ByteSpider (`bytedance`) was the top *served* (not 429'd) crawler at ~315
   req/min — first throttle/block candidate in `src/proxy.ts` if the box is hot.

12. **Node RSS climbs unbounded while the V8 heap stays flat → glibc malloc
   arena fragmentation, NOT a JS leak.** Jun 11 2026: prod RSS grew to 4.8-6GB
   and kernel-froze the box repeatedly. Two heap snapshots diffed (kill -USR2,
   `--heapsnapshot-signal=SIGUSR2` in NODE_OPTIONS): **RSS +757MB but JS heap
   only +30MB** between them — the growth was native/external, not JavaScript.
   Cause: the ISR `cache-handler.cjs` gzip/gunzips on every cache op; under
   crawler load that churns large Buffers, and glibc's default malloc arenas
   (8 × nCPU) retain freed chunks instead of returning them to the OS. Fix:
   **`MALLOC_ARENA_MAX=2`** in the PM2 `env` (ecosystem.config.cjs). Verified:
   RSS plateaued ~1GB (oscillating 980-1080, memory returning to OS) over 35min
   vs the old unbounded climb. Diagnosis signature: `ps rss` ≫ heap snapshot
   total; RSS grows while `process.memoryUsage().heapUsed` is flat; app does
   heavy zlib/Buffer work. Don't chase it in JS — it's the allocator. (Heap
   caps like `--max-old-space-size` do NOT bound this; it's external memory.)
   `MALLOC_ARENA_MAX` must be a real process env var — PM2 `--update-env` reads
   the ecosystem `env` block, NOT arbitrary shell vars.

13. **Six-day outage from ONE OOM (Sep 3–9 2026): memory exhaustion killed the
   NETWORK, not just the process — and nothing could auto-recover it.** During a
   ~2× traffic surge (105-109k req/h vs 55-66k the day before; one Mac-Chrome UA
   string did 156k req/3h and passes the shed; `person` top page type),
   `next-server` grew to **5.8GB anon RSS** — with `MALLOC_ARENA_MAX=2` AND
   `--max-old-space-size=3072` both applied (verified in `/proc/<pid>/environ`), so
   this is NOT the item-12 arena bug; the growth is still undiagnosed (take a
   `kill -USR2` heap snapshot next time RSS passes ~2GB). Sequence: the 2GB
   swapfile filled → 26MB/s sustained swap-in (`EBSReadBytes` ~7.9GB/5min, CPU
   56%, egress → 0) → **`systemd-networkd: ens5: Could not set DHCPv4 address:
   Connection timed out` → `ens5: Failed`** → kernel OOM-killed next-server 13s
   later → memory freed, PM2 restarted Next within 3s, cron kept running (nightly
   pg_dump CPU spikes for 6 days, every S3 upload failed) — but networkd never
   retried DHCP, so the instance had no IP until a manual `aws ec2
   reboot-instances` (restored in 28s; ACPI shutdown was clean).
   - **Signature of "guest alive, NIC dead"**: `describe-instance-status`
     instance=`impaired` + system=`ok`; `NetworkOut` EXACTLY 0 while CPU still
     shows periodic cron spikes; nightly S3 backups stop; the box's own
     `MovieBrowser/DiskUsedPercent` heartbeat stops; `get-console-output --latest`
     ends in the `Out of memory: Killed process … next-server` line. Check these
     BEFORE suspecting billing, DNS, or the CDN (the Sep 9 question was "is it the
     unpaid AWS bill?" — the account API worked and CloudTrail showed no stop).
   - **Every safeguard was dead, each for its own reason** (all still open as of
     Sep 9 unless noted): (a) PM2 `max_memory_restart: 1500M` binds to the process
     PM2 spawned — `script: "npm", args: "start"` → PM2 monitors **npm (64MB in
     `pm2 ls`)**, never the grandchild `next-server` (1GB+); the cap can NEVER
     fire. Point PM2 at the next binary directly. (b) `pm2-ubuntu.service` has
     `OOMPolicy=stop`, so an OOM kill of next-server stops the whole PM2 unit
     (it came back via `Restart=`, but don't rely on it) — set `OOMPolicy=continue`.
     (c) `beta-status-check-failed` has ONLY an SNS action — adding
     `arn:aws:automate:ap-south-2:ec2:reboot` would have ended this in minutes.
     The alarms are CLI-created, NOT in Terraform. (d) The ClickHouse container
     had restart policy `no` (created before compose said `unless-stopped`) and
     did not return after the reboot — FIXED in place with
     `docker update --restart unless-stopped analytics-clickhouse` (avoid
     `compose up` recreation: part-merge backlog CPU spike). (e) EC2 serial
     console access is disabled at the account level, so there was no way in.
     (f) `~/.pm2/logs/next-out.log` was unrotated (7.7GB by Oct 8) — FIXED Oct 8
     2026 with a system logrotate config, see item 17.
   - Memory budget reality check: `infrastructure.md` budgets Next at 600MB; it
     idles at ~1GB RSS right after a cold boot and reached 5.8GB. The 2GB swapfile
     turns an OOM (fast, recoverable) into an 80-minute thrash that starves
     userspace daemons — that is what took networkd down.

14. **Heap-OOM crash loop from UNBOUNDED render concurrency (Sep 14–15 2026) —
   the "prod hanged" that was really a 10-minute restart cycle.** Signature: PM2
   log `App [next:3] exited with code [134]` every 7–12 min (12× on Sep 14
   04:38–06:58 UTC, again Sep 15 04:28/06:29/06:40), `next-error.log` shows
   `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed -
   JavaScript heap out of memory` (the V8 `--max-old-space-size=3072` cap), a
   3-minute-old next-server already at 2.9GB RSS / 147% CPU, **`ss -tan '( sport =
   :3002 )'` showing 450–520 ESTAB + 351 CLOSE-WAIT + accept backlog 512/511**,
   `curl localhost:3002/` returning nothing, origin TTFB 21s while the edge served
   cached HTML — and **Postgres IDLE** (24 idle / 1 active), so not a query.
   CLOSE-WAIT is the tell: Next was still rendering pages for clients that had
   already hung up. Traffic: 45k origin renders/hr from a no-JS fleet (81% CN,
   03:00–07:00 UTC daily; see `cdn.md` → FORGED-PERSONA sheds) on top of ~25k/hr
   baseline fleet; confirmed humans that hour: 1 session. Heap ∝ in-flight
   renders, so the fix is to BOUND in-flight renders, not to chase a leak:
   - **Caddy admission control** (`unhealthy_request_count 96` + `lb_try_duration
     15s`) — the structural fix; and the two forged-persona sheds that remove
     the fleet itself. Both in the Caddyfile, applied with a container recreate,
     no deploy. Result: 0 restarts in the following hours, RSS flat ~2GB, load
     4.3→0.7, in-flight 520→13.
   - **PM2 now supervises next-server directly** (`script:
     node_modules/next/dist/bin/next`, `max_memory_restart 4000M`). With
     `script: "npm"` PM2 monitored npm — `pm2 ls` said 61mb while next-server was
     at 4.8GB — so the cap could never fire (this was Sep 3 follow-up #1). Apply
     a `script` change with `pm2 delete next && pm2 start ecosystem.config.cjs
     --only next && pm2 save`; `startOrReload` does not pick it up.
   - **Don't heap-snapshot a 4.8GB process on a dying box** — the snapshot needs
     memory ≈ heap and pauses the process; take it at ~2GB on a quiet box, and
     only once concurrency is bounded (otherwise it just shows N in-flight
     renders).
   - **Do the cheap triage in this order:** `pm2.log` restart timeline → `grep
     FATAL next-error.log` → `ss -tan` state counts on :3002 → `ps rss/pcpu` of
     next-server sampled 25s → `pg_stat_activity` → ClickHouse
     `page_views` per hour by `country`/`bot_type`/`uniq(session_id)` (a fleet =
     sessions ≈ requests, 0 `lcp>0`, 0 authed) → `tcpdump -i lo 'tcp dst port
     3002'` for headers ClickHouse doesn't store. CloudWatch `NetworkOut` spikes
     of 2.7GB (02:30 UTC) and 5.4GB (04:00 UTC) are the nightly `pg-backup.sh`
     and `clickhouse-backup.sh` S3 uploads — they land INSIDE the fleet window
     and compound it (CPU 99% at 03:56), but they are not the cause. (Why is the
     ClickHouse backup 5.4GB for ~130MB of analytics data? Unchecked — worth a look.)
   - **Verify a Caddy shed against the ORIGIN, and test the matchers in a
     throwaway Caddy first** (`:8099`, `admin off`, matchers + `respond 200`,
     a curl battery of forged vs real header sets) — regex/quoting mistakes in
     a Caddyfile are otherwise found by real users.

15. **CLIENT BUNDLE: barrel imports shipped ~1MB gz of JS to EVERY route,
   including Prisma, the AWS SDK and the Tiptap editor (found Oct 8 2026).**
   Prod movie page loaded 34 first-party chunks = 4.2MB raw / 1.15MB gzip; even
   `/privacy` carried the same set. Real-user p75 LCP on detail pages was
   3.1–3.5s and mobile INP p75 416–850ms (`analytics.performance`, confirmed-human
   sessions, 30d). Root causes, all invisible to typecheck/lint/tests:
   - A `"use client"` card (`media-card.tsx`, on nearly every page) imported one
     badge from the `@/components/features/discussion` barrel. The barrel also
     exports a SERVER component (`DiscussionSection`), and anything a client
     module imports is compiled for the client — so `@/server/db/postgres`
     (Prisma browser runtime), `semantic-search` → `cohere-generator` → the
     Bedrock SDK, plus crypto/stream/buffer polyfills all went to the browser.
   - **In an RSC page, every `"use client"` component a barrel re-exports becomes a
     client reference of that route — used or not.** The movie/series pages
     imported the reviews/discussion barrels, so both Tiptap composers (~0.9MB
     raw) shipped although they only mount on click.
   - `media-overview.tsx` imported the admin barrel for an admin-only footer →
     the whole admin dashboard + recharts on every detail page.
   - `providers/index.tsx` `dynamic()`-imported `SearchCommand` but imported
     `useSearch` from the search barrel that also exports it → defeated the lazy
     load (cmdk eager everywhere).
   - zod in a client component (`web-reactions.tsx`) = ~62KB gz incl. every locale.
   FIX: direct file imports, `next/dynamic` for the composers/admin modals, a
   hand-rolled guard instead of zod. Entry JS (gz): home 993→272KB, movie
   993→334KB, series 1008→349KB, person 991→272KB.
   **How to measure (Turbopack prints NO per-route sizes in `next build`):**
   - Per-route entry JS: eval `.next/server/app/<route>/page_client-reference-manifest.js`
     and sum `entryJSFiles` (gzip -9 each). Same numbers before/after = valid A/B.
   - WHO imports a heavy module: `npx next experimental-analyze -o` (Next 16.1+,
     no server) writes `.next/diagnostics/analyze/data/modules.data` — 4-byte BE
     length + JSON header (`modules[].ident`), then BE-u32 adjacency arrays
     (`module_dependents`: count, M+1 offsets, edges). BFS upward from e.g.
     `@tiptap/extension-emoji [app-client]` to `src/app/layout.tsx` prints the
     exact import chain. A `src/server/**` module showing up as `[app-client]` is
     always a bug.
   - Against prod: `curl` the page HTML, fetch each `/_next/static/chunks/*.js` it
     references (static, edge-cached), grep for library names.
   **Rules:** never import a feature barrel (`@/components/features/<x>`) from a
   `"use client"` file or from a page — import the file. Keep editors, charts and
   admin tools behind `next/dynamic`. Never let a client file value-import from
   `@/server/db` or `@/server/services` (type-only imports are fine).
   **Anything the ROOT `Providers` mounts is in every route's entry JS (Oct 9 2026).**
   The hover preview and the quick-info drawer are mounted there. So their body (the
   whole TitleActions stack: SaveButton + list picker, RateButton, QuickLog form,
   LoginDialog) is `next/dynamic` (`hover-card/lazy-preview-body.tsx`) and preloaded at
   the 200ms hover-warm. The panel stays hidden until the body has height. Removing the
   media barrel import from the hover files and lazy-loading the body moved entry JS
   (gz, same method as above): home 249.0→195.4KB, browse 267.6→208.5KB,
   privacy 240.2→165.2KB. Movie/series/person were flat (−0.4/−0.5/−1.3KB) because the
   detail action bar ships those primitives anyway.

15b. **RSC payload: what a client island RECEIVES ships in every cached page (Oct 12 2026).**
   `/u/*` HTML was 912KB in dev (79KB gz); half of it was the taste section. Two causes,
   both invisible to tests: (a) a client provider and the owner-only editor switch took
   the WHOLE profile DTO as a prop "for the owner" — it serialized for every visitor
   (49KB, 43KB of it the taste snapshot). The owner now reads its fresh profile from
   context only; client islands get slim props (`TasteHintState`, not the snapshot).
   (b) server components passed a rendered `<EvidenceGrid/>` as `children` of a
   client `ExploreTrigger` that mounts children only when OPEN — but a server element
   handed to a client island is rendered on the server anyway, so every closed mood
   chip shipped its full poster grid in the payload. Pass data and render a lazy client
   body (`LazyEvidenceGrid`). Result 912KB → 650KB (taste share 430KB → 167KB).
   **Measure it:** curl the page, join the `self.__next_f.push([1,"…"])` strings, count
   a distinctive token (`"title":"Interstellar"` appeared 34× for one title), and diff
   against the same page with the section turned off.

16. **A hardcoded lookup id made a whole feature silently inert — and fixing it
   would have been a perf regression (Oct 8 2026).** `smart-discover.ts` used
   `source_id = 1` for TMDB ratings, but `data_sources` ids are autoincrement
   (TMDB = 6 in prod). With `minVotes` defaulting to 50, every call returned 0
   rows in ~10ms — the AI agent's `smart_discover` and the detail-page embedding
   "Similar" row never worked (prod log sample: 3,415/3,415 calls resultCount 0).
   Fixed by slug (`TMDB_SOURCE_ID_SQL`). **But the fixed similarTo query is a
   filtered seq scan — there is NO vector index on `movies/series.embedding`:
   EXPLAIN ANALYZE 8.2s cold / 557ms warm with 2 parallel workers.** It ran inside
   every cold detail render, so `getSimilarItems` now skips it unless
   `includeEmbedding: true`. Lesson: when a query is suspiciously fast, check that
   it returns rows before trusting the latency; and EXPLAIN the *fixed* query
   before shipping a correctness fix on a render path. Re-enabling embedding
   "Similar" needs an HNSW index first (pgvector 0.8.2 is installed; use
   `hnsw.iterative_scan` because the minVotes/adult filters apply after the ANN
   search, and add it via hash-gated raw SQL since Prisma can't express it).

17. **Log volume: `next-out.log` reached 7.7GB, unrotated (Oct 8 2026).** ~216MB/day;
   a 20-min sample by bytes was 67% `smart_discover` + `get_similar_items` info
   logs (one per detail render) and ~17% bare `console.log` hydration trace
   (which bypasses the Pino level entirely). Now debug-level
   (`hydration/debug-log.ts` `hydrationDebug()`); `/etc/logrotate.d/pm2-ubuntu`
   on the box (daily, maxsize 200M, rotate 4, copytruncate — PM2 opens logs
   O_APPEND, so truncation is safe; verified via `/proc/<pid>/fdinfo` flags).
   Never grep the live log on the box; `tail -c 3M` it and analyse locally.
   Rule: anything that fires per render/refresh logs at `debug`, and never use
   `console.log` in server hot paths.
   **Nov 24 2026 sweep:** every `console.log` under `services/hydration/**` now goes
   through `hydrationDebug` (the `[Hydration/TMDB] Season N: X episodes` lines were
   back at hundreds/hour); expected conditions left `next-error.log` (TMDB-404
   refresh skip, person 404 → info). YouTube: a 403 is AMBIGUOUS — `commentsDisabled`
   vs `quotaExceeded`/`rateLimitExceeded` — tell them apart by
   `error.errors[0].reason` (`classifyYouTubeError` in `services/youtube.ts`). The
   old code cached EVERY 403 as "comments disabled" for 7 days, so a quota blip
   poisoned the cache; quota now opens a 30-min backoff with one warn.

17b. **React #418 on EVERY page from one `useState` initializer (Nov 24 2026).** The
   navbar's `isMac` lazy initializer returned `true` on the server and read
   `navigator.platform` on the client, so every non-Mac visitor's first render said
   "Ctrl" against the server's "⌘" → hydration error → React discards the server
   HTML and re-renders the whole page client-side (a per-visit perf cost on every
   route, invisible to typecheck/lint/unit tests). A `useState` initializer must
   return the same value on server and client; read browser APIs in an effect (or
   `useSyncExternalStore` with a server snapshot). Detect: prod console
   `Minified React error #418`, or diff JS-off HTML against hydrated DOM text; the
   tell that the whole tree re-rendered is `useId` values flipping `_R_…` → `_r_…`.

18. **A page that reads `searchParams` is uncacheable everywhere — /browse was
   ~102k bypassed origin renders/day (Oct 2026).** Cloudflare `cacheStatus`
   for `/browse`: 102k `bypass/200` + 17.7k `499` per day; ClickHouse showed the
   views were almost all PLAIN `/browse` from crawlers following breadcrumb/
   footer links, not filter permutations (the proxy logs `pathname` only — use
   Cloudflare GraphQL by path; `clientRequestQuery` is NOT available on Free).
   Pattern that fixed it, reusable for any filterable list page:
   - page = filter-agnostic ISR shell (`revalidate`, no dynamic APIs) rendering
     the default list; `?query` variants are served the same ISR entry;
   - the URL is read client-side by a tiny component that calls
     `useSearchParams()` inside its OWN `<Suspense>` (so only it bails out of
     static rendering) and reports the key up after mount — first render and
     hydration use defaults, so no hydration mismatch;
   - filtered data comes from a **GET route outside `/api/`** (the Cloudflare
     anon cache rule excludes `/api/*`) with `s-maxage`, answering ONLY the
     canonical query form (whitelisted keys, sorted id lists, defaults omitted,
     page last) — everything else is a cacheable 400, so the edge key space is
     bounded. Server actions are POSTs: never use one for cacheable reads.
   - gate Back-nav scroll restoration on "URL synced AND results for those
     params loaded" (`DiscoverGrid restoreReady`), not on the default grid.
   Files: `src/app/browse/{page,client}.tsx`, `src/app/browse/results/route.ts`,
   `src/lib/discover-results.ts` (+ test).

19. **pgvector HNSW (Oct 2026) — three traps, all verified on a restored prod dump.**
   - `prisma db push` DROPS a plain `USING hnsw (embedding …)` index as drift
     (`prisma migrate diff --from-url … --to-schema-datamodel … --script` shows the
     `DROP INDEX`), but ignores EXPRESSION indexes. So the indexes are on
     `(embedding::halfvec(1024))` — which also halves them (movies 313MB) — and
     queries must order by exactly `embedding::halfvec(1024) <=> q::halfvec(1024)`.
   - One query with filters + a blended ORDER BY never uses the index: the
     planner drives from the selective TMDB vote-count EXISTS and computes every
     distance. Take the nearest N in a `MATERIALIZED` CTE with NO filters, then
     filter + re-rank outside (`smart-discover.ts`, `vector-index.ts`).
   - `hnsw.ef_search` defaults to 40 and caps how many rows one scan returns;
     `SET LOCAL ef_search = N` (+ iterative scan) in the SAME batch transaction.
   Numbers: 200 candidates 8ms warm, 15-60ms cold first hit; old query 316ms on
   the same data (8.2s cold on prod). Random vectors are useless for this
   benchmark (no structure → near-exhaustive graph walk); restore the real
   tables from the nightly S3 dump into a SEPARATE dev DB
   (`pg_restore -t movies -t series -t ratings -t data_sources`, add PKs/indexes).
   **Oct 10 2026 additions** (restored prod dump, eval container :5437): with
   `iterative_scan = relaxed_order` an id-exclusion predicate INSIDE the CTE keeps the
   Index Scan (+Filter, 300 rows, 31 ms cold / 12 ms warm for a 1,405-id exclusion
   list) — that is now the only allowed in-CTE predicate (`vector-search.ts`). The
   after-LIMIT TMDB vote floor removes ~85% of embedded movies, so small LIMITs starve
   (recall of the exact top-160: .37 at k=150, .75 at k=1000). All catalog ANN goes
   through `annSearch` in `vector-search.ts` — see `taste-profile.md`.
   **A large LIMIT flips a SMALL table to a seq scan, even in the unfiltered CTE.** At
   k=ef=1000, series on the eval dump (24k embedded) ran a Parallel Seq Scan + top-N
   sort. The index held up to k≈650 and the plan flipped at 700. Movies (120k) kept the
   index at 1000. So `annMaxK` caps series at 500, and every scan sets
   `hnsw.max_scan_tuples = 10000` to bound walks past in-scan exclusions. EXPLAIN every
   table at the k you ship; one table passing proves nothing about the other.
   Build: deferred background deploy step (`scripts/apply-vector-indexes.sh`,
   15 min after deploy, 1 worker, 512MB m_w_m, CONCURRENTLY, hash written only
   when both indexes are `indisvalid`). Local build: series 17s, movies 100s.
   Similar uses it only when `hasVectorIndex()` says the index is valid.

20. **framer-motion is LazyMotion + `m` (Oct 2026).** `MotionProvider` (root
   Providers) loads `domAnimation` as an async chunk; `strict` rejects `motion.*`.
   −27KB gz on every route. Use `m` from "framer-motion"; if you add `layout`,
   `layoutId` or `drag`, switch the features to `domMax` — otherwise the
   animation silently does nothing. Prefer the Web Animations API (`el.animate`) for
   one-off geometry morphs: it is native, costs 0KB, and needs no domMax. The card
   preview's grow-out (`hover-card/preview-morph.ts`) is clip-path + a ghost layer on
   WAAPI. **Variant propagation does not replay for children that mount after the
   parent animated.** Preview rows that arrived with late data stayed at `opacity: 0`
   until each row got its own `initial`/`animate` (Oct 9 2026). Verify by pausing
   `document.getAnimations()` at a `currentTime`; headless screenshot latency outlasts
   a 260ms animation. Verify with a page sweep that no element is
   stuck at its `initial` opacity after load.
   **The follow-on (Oct 10 2026): an entrance stagger on LATE rows is an empty block.**
   With the fix above, late rows still kept the stagger delay (80ms + 40ms × index,
   so 200-300ms for ratings/cast) while the panel had already jumped to full height:
   ~160px of black under the actions in every cold-data screenshot. Rows mounting
   after open now fade with delay 0, and the panel's growth is FLIPped on clip-path
   (`growPanel`, applied in the ResizeObserver callback so no frame paints the new
   height unclipped). Reproduce cold data by delaying `next-action` POSTs in
   `page.route` (~1.2s): a warm PG answers in milliseconds and hides it.

21. **One never-settling render wedges an ISR URL FOREVER (Oct 18 + Oct 29 2026).**
   Symptom: ONE title is a Cloudflare 524 every time while the rest of the site is
   fine. The origin sends 0 bytes (not slow, nothing), and `curl localhost:3002`
   hangs the same way. Cause: Next's `ResponseCache` coalesces requests per cache
   key in a `Batcher` (`getBatcher` key `<path>-0`, `revalidateBatcher` key
   `<path>`) with NO timeout. If the first render's await never settles, every
   later request for that URL joins it for the life of the process. On a cache
   miss nothing is served stale. An ISR render also never streams: it waits for
   EVERY Suspense boundary, so one hung await anywhere in the tree is enough.
   - **Scale.** Oct 18: 36 series URLs in a 6-day-old process. **Oct 29: ~150
     movie/person/series URLs still pending across two samples 2 minutes apart**
     (198 in the first), in an 11-day-old process. They included Frankenstein
     (stuck since 03:54:58Z, inside the fleet window), Avengers: Endgame, Toy
     Story 5, Super Mario, Good Will Hunting, Slow Horses, and Future Man AGAIN.
     Some keys cleared between the samples, so slow multi-minute renders exist
     alongside the permanent ones. Clusters per series id (30 `discuss/sXeY` pages
     of one show) = a crawler burst that all joined the stall at the same moment.
   - **The Oct 18 conclusion ("a Prisma op that never settles") was WRONG, or at
     least not the whole story.** The 30s per-op Prisma deadline shipped then
     (`operation-deadline.ts`) fired 16 times in 11 days (all
     `$queryRaw`/`$executeRawUnsafe`, clustered at 19:00/20:00 UTC = the
     taste-baseline and IMDb crons loading PG). Every one of those rejected
     cleanly, and wedges kept accumulating at ~14/day anyway. **The hanging await is
     still UNIDENTIFIED.** Ruled out on Oct 29: the DB (0 ungranted locks, no long
     transactions, the title's rows intact, and a fresh process renders every
     wedged URL), outbound sockets (only transient TMDB/Lambda TLS), cache-service
     and Next's fetch lock (no permanent path; Next only takes the IncrementalCache
     fetch lock for explicitly cached fetches, and ours are `auto no cache`).
     Interactive `prisma.$transaction(async tx => …)` begin/commit are NOT covered
     by the per-op deadline, but none is on a detail render path.
   - **The strongest clue so far points INTO Next/React, not our data layer.** In
     the FRESH process, two person pages wedged within 31 minutes
     (`/person/3655877/hyein`, `/person/2715237/tui-thiraphat-sajakul`). Their
     TMDB payloads were already in the L2 file cache (one written by the OLD
     process, so the new render read it synchronously). The person render tree
     has no other server awaits: the layout and every person component are client
     or sync. Slug variants of the same ids rendered and 308'd in 0.1s. Neither had
     an ISR entry on disk, so they hung inside the render, not in `set()`.
     Rejected locally against a prod build: a client abort mid-render, HEAD, RSC,
     prefetch, and RSC-without-`_rsc`. None wedges. Next suspects: Next 16.1.0
     internals (Kosh on the same box runs 16.2.x), and client-component SSR
     suspending on something that never resolves.
   - **The structural fix (Oct 29): a RENDER deadline, whichever await hangs.**
     `src/server/observability/render-deadline.ts`, installed from
     `instrumentation.ts`, patches `handleResponse` on Next's `AppPageRouteModule`
     (`next/dist/compiled/next-server/app-page-turbo.runtime.prod.js`, required via
     `createRequire(cwd)` so it is the SAME module instance the page chunks use).
     Each cacheable render (`cacheKey` set) races a 90s timer
     (`RENDER_DEADLINE_MS`, under Cloudflare's 100s). On timeout it rejects, Next
     releases both Batcher keys, the request gets a plain-text 500 (no
     Cache-Control, so Cloudflare does not cache it), and the next request renders
     afresh. Proof it is live: `render_deadline_installed` in `next-out.log` at
     boot (`render_deadline_not_installed` = a Next upgrade broke the shape;
     `render-deadline.test.ts` pins it against the installed runtime).
   - **It also names the culprit next time.** Each render runs in an
     AsyncLocalStorage `RenderContext` (`src/lib/render-context.ts`). Prisma ops
     (`prisma:<Model>.<op>`), cache-service fetches (`cache:` / `cache-join:` =
     joined another render's in-flight fetch), the hydration limiter
     (`hydration-queue:` vs `hydration:`), and every outbound fetch (undici
     diagnostics channels, `fetch GET <origin><path>`, query string dropped)
     register as pending. Logs: `render_slow` (warn, >30s, `RENDER_SLOW_MS`),
     `render_deadline_exceeded` (error; `pending` oldest-first, `lastSettled`,
     `startedOps`/`settledOps`, `abandonedOutstanding`, `activeRenders`, `rssMb`),
     `render_settled_after_deadline` (warn: it was slow, not hung). Also a
     ClickHouse `errors` row (`error_source='render'`, `error_type='render_deadline'`).
     **When it fires, read `pending`:** a non-empty list names the await; EMPTY with
     `startedOps == settledOps` means the hang is in an untracked await, and
     `lastSettled` says where in the tree it stopped. Wrap that await with
     `trackPending(label, promise)` (returns the same promise, so it is safe on a
     PrismaPromise). Validated end-to-end in a local prod build against a
     hanging DB: the report listed `hydration:movie:27205`,
     `prisma:Movie.findUnique`, `prisma:AiData.findFirst`, and the second request
     re-rendered instead of joining.
   - **What it cannot do:** cancel the hung render. It is abandoned and keeps its
     memory until it settles, if ever (`abandonedOutstanding` counts them). PM2's
     `max_memory_restart` on next-server is the backstop. For a stale-entry
     background revalidation that hangs, Next re-sets the old entry with a 3-30s
     revalidate, so a deterministic hang would retry (and abandon) a render every
     ~2 minutes for that URL. Watch for one `cacheKey` repeating.
   - **Remediation if it recurs anyway = `pm2 restart next`.** Before restarting,
     dump the wedged keys cheaply (17ms, safe on prod): open the inspector
     (`kill -USR1 <pid>`) and `Runtime.evaluate` with `includeCommandLineAPI: true`
     over `require.cache`: for each key containing `/.next/server/app/`, take
     `exports.routeModule.responseCache` and list
     `[...getBatcher.pending.keys()]` / `[...revalidateBatcher.pending.keys()]`.
     Sample twice a few minutes apart and keep only keys present in both.
     `process._getActiveRequests()` gives `TCPConnectWrap` `address:port` and
     `GetAddrInfoReqWrap` `hostname` too. The Oct 29 dump is
     `~/wedge-diag/pending-before-restart-*.json` on the box.
   - **Live-process diagnosis recipe (prod-safe parts):** `kill -USR1 <next pid>`
     opens the inspector on 127.0.0.1:9229 (localhost only). Drive it with a
     ~20-line CDP client over Node 22's global `WebSocket`. Cheap:
     `Runtime.evaluate` of `process._getActiveHandles()` grouped by remote
     address. **EXPENSIVE: `Runtime.queryObjects(Map.prototype)` walks the whole
     heap and FROZE prod for 91s.** Never use it; the `require.cache` route above
     reaches the Batchers without a heap walk. A heap snapshot is unsafe here
     while next-server has hundreds of MB in swap (it pages everything in and
     needs about heap-size of native memory; swap thrash was the Sep 3 outage).
   - **Discriminate in 2 minutes:** start a throwaway `next start -p 3111` from the
     same build dir (`NODE_ENV=production`, same env) and request the wedged URL,
     or just restart. A fresh process rendering it means stuck in-process state,
     not a broken page or bad DB rows. **`pkill -f "next start -p 3111"` also
     matches your own `ssh … bash -c` command line**. Kill by PID instead.
   - `ps -o pcpu` is the lifetime average, not instantaneous CPU. It reads the
     same "48%" every sample and tells you nothing about a hang.
   - **ONE CAUSE FOUND (Nov 24 2026): a `Next-Router-Prefetch` header WITHOUT `RSC`.**
     Signature: `pending: []`, `startedOps` == exactly the Prisma calls of that
     route's `generateMetadata` (discuss: Series.findUnique + Comment.count; person:
     the Person.findUnique write-back read), the page body issued nothing, and
     `abandonedOutstanding` only ever grows (these never settle). Same keys again and
     again in clusters (`/series/306391/discuss/s1e13..15` + `/discussions` ~60×/3
     days) = the links on one discuss page, i.e. client prefetches. Chain, all read
     from Next 16.1.0 source: base-server treats a request as RSC only with `RSC: 1`,
     so the app-page handler does not strip the flight headers → `app-render`
     `parseRequestHeaders` still reads the prefetch header → `create-component-tree`
     skips the page segment at loading.tsx (or everywhere when the tree has none,
     i.e. person) → `InnerLayoutRouter` hits `rsc === null` → `use(unresolvedThenable)`
     → the ISR HTML render waits forever. How the shape arrives: the proxy 308s a
     non-canonical slug, Next strips `_rsc` from the URL middleware sees and does NOT
     re-add it on redirects, the browser follows with the router headers, and our
     Cloudflare Transform Rule removes `rsc` when `_rsc` is absent but keeps the
     others. The 308s came from the media-resolver LRU having NO TTL: renamed series
     (197604 "Power Play"→"Body to Body", 115128, 336006 first resolved slugless)
     kept their OLD slug as canonical, so every link the page itself renders was
     308'd. Person pages get the same shape from `permanentRedirect()` in
     generateMetadata. FIX: `server/observability/orphan-flight-headers.ts` strips
     the router headers from any non-RSC request in a `handleResponse` patch (logs
     `orphan_flight_headers_stripped`), the deadline report now carries `request`
     (router-header shape of the request that started the render), and the slug LRU
     expires (1h slug, 24h NOT_FOUND). Still worth doing at the edge: extend the
     Cloudflare `rsc`-strip Transform Rule to also drop `next-router-prefetch`,
     `next-router-state-tree`, `next-router-segment-prefetch` when `_rsc` is absent.

22. **"Similar" for a title WITHOUT an embedding ran a whole-catalog popularity scan
   on every cold detail render (Nov 16 2026, web-1 at load 13-15 for a day).**
   `smartDiscover({ similarToId })` looked up the source title's embedding and, when
   it was NULL, silently fell through to `ORDER BY m.popularity DESC` over the WHOLE
   table with the per-row `EXISTS (ratings … vote_count >= 100)`. Only 121k of 1.18M
   movies and 25.6k of 177k series are embedded, so ~90% of cold movie/series renders
   ran it. Plan: Parallel Index Scan on `ratings_source_id_idx` (all ~620k TMDB rating
   rows) → nested loop into `movies_pkey` → sort. It also returned the most popular
   titles overall as "similar".
   - **Signature (all read-only, all cheap):** `pg_stat_user_indexes` with an absurd
     `idx_tup_read / idx_scan` on a low-selectivity index (ratings_source_id_idx:
     64 BILLION tuples in 103k scans in 32h, i.e. ~620k per scan) plus billions of
     `idx_scan` on a parent PK (movies_pkey 2.45B); `pg_stat_activity` full of the same
     `SELECT m.id, m.title … NULL::float as semantic_score` text in `DataFileRead`;
     `render_slow` reports pending `prisma:$raw.$queryRawUnsafe`; `prisma_op_timeout`
     on `$queryRawUnsafe` (215 in 11.5h, every one this query).
   - **Size of it:** 56,466 calls in 11.5h, p50 8.4s / p90 18s, ≈572k query-seconds,
     i.e. ~14 running at once on 2 vCPU; `activeRenders` p50 82 against Caddy's cap
     of 96, ~5 TB of block reads since the restore, swap thrash from in-flight render heap.
   - **Fix:** no source embedding → return `[]` after the PK lookup
     (`smart_discover_similar_no_embedding`, debug); the TMDB recommendations fill the
     row. Pinned in `smart-discover.test.ts`. The `smart_discover` summary for
     similarTo calls is debug now too (it was 17 MB of info lines per 11.5h).
   - **Lesson:** a "fallback" that changes the query SHAPE (vector → full sort) is a new
     query with its own cost; it needs its own EXPLAIN on prod stats, not the vector
     path's numbers. Check what a fallback costs at the catalog's real coverage (here
     10% embedded), not at the coverage you plan to have.

## Metrics: where time and resources go (Nov 16 2026)

ClickHouse is parked on web-1, so these three feeds are plain JSONL files in
`~/metrics/` (outside the deploy dir; `JOB_METRICS_DIR` overrides, `off` disables).
Read all three with ONE command on the box (small files, safe at any load):

```
node ~/movie-browser-next/scripts/metrics-report.cjs            # last 24h
node ~/movie-browser-next/scripts/metrics-report.cjs --hours 72 --json
```

| Feed | Writer | Cadence | What |
|---|---|---|---|
| `job-runs-YYYY-MM.jsonl` | `scripts/lib/job-run.cjs` (`startJobRun(job).finish({rows})`) | 1 line per cron run | status, durationMs, the job process's own CPU ms + peak RSS, `rows` by kind, `rowsWritten` |
| `render-stats-YYYY-MM-DD.jsonl` | `src/server/observability/render-stats.ts` (started by render-deadline) | 1 line/min | cacheable renders/min, ok/error/deadline/slow, p50/p95/max ms, peak in-flight, event-loop delay p50/p99/max, RSS/heap, load1 |
| `box-YYYY-MM-DD.jsonl` | `scripts/box-stats.sh` (SYSTEM crontab, */5) | 1 line/5 min | load, mem avail, swap used + cumulative pswpin/out, PSI cpu/mem/io avg60, free disk / and /data, next-server RSS+swap, PG conns/active/IO-wait/lock-wait/longest query + cumulative commits, blks_read/hit, tup_returned/updated, temp_bytes |

- The same `job_run_summary` / `render_stats` lines also land in the job's PM2 log /
  `next-out.log` (Pino shape), so `tail -c 3M … | grep '"render_stats"'` works too.
- **Every new cron job calls `startJobRun`** after its cron-window guard (deploy-time
  skips are not runs) and `finish({ rows })` with what it WROTE; read/no-op kinds use
  the names `unchanged / skipped / scanned / matched / selected* / read / total / keys` so
  `rowsWritten` stays honest. A job whose `rowsWritten` is a large share of its table
  every night is the popularity-sync anti-pattern (loose threshold → nightly rewrite).
- **Install the box sampler once** (system crontab, so it keeps sampling when PM2 is
  what broke): `( crontab -l 2>/dev/null; echo '*/5 * * * * /home/ubuntu/movie-browser-next/scripts/box-stats.sh >/dev/null 2>&1' ) | crontab -`.
  sysstat already records `sar -q` (load), `-r` (mem), `-W` (swap pages/s) every 10 min
  for history before that.
- Cost: render-stats is an array push per render + one line/min; box-stats is /proc
  reads + one `docker exec psql` over stats views (~50 ms CPU); job-run is one
  appendFile per run. `RENDER_STATS=off` disables the render feed.
- **Not covered yet: per-query Postgres time.** That needs `pg_stat_statements`
  (`shared_preload_libraries` → a Postgres restart; proposed in
  `docs/perf-audit-2026-11-16.md`). Until then use `pg_stat_user_tables` /
  `pg_stat_user_indexes` deltas: a huge `idx_tup_read/idx_scan` or `seq_tup_read` names
  the table, `pg_stat_activity` names the query (item 22 was found exactly this way).

## Testing a fix

- **App perf:** re-run the Playwright TTFB / POST-timing scripts above against beta after deploy; compare before/after. Confirm load average dropped via SSH.
- **ClickHouse config:** validate locally before shipping —
  ```
  docker run -d --name ch-test --cpus 0.9 -v <cfg>:/etc/clickhouse-server/config.d:ro clickhouse/clickhouse-server:25.12
  docker logs ch-test            # must NOT exit 36 / crash-loop
  docker exec ch-test clickhouse-client --query "SELECT getServerSetting('concurrent_threads_soft_limit_num')"
  docker exec ch-test clickhouse-client --query "SELECT count() FROM numbers(200000000)"  # large query still completes
  ```
- **EXPLAIN before trusting an index:** `docker exec movie-browser-postgres psql ... -c "EXPLAIN ANALYZE <query>"` — confirm Bitmap Index Scan, not Seq Scan, and check the actual row/time.
- **Always verify on beta, not assumptions** (see `superpowers:verification-before-completion`).

## Deploy pipeline gotchas (cost real time — see `.github/workflows/deploy-ec2.yml`)

- `docker compose exec` reads stdin **even with `-T`**. Inside the deploy's `ssh <<'EOF'` heredoc it will **swallow the rest of the script** (steps after it silently don't run, deploy still exits 0 → "successful" deploys that never restarted PM2). Always `</dev/null` on in-heredoc `docker compose exec/ps`.
- Don't `docker compose up --wait` on ClickHouse — it fails the whole deploy when CH is unhealthy, but the **app only needs Postgres**. Wait on `pg_isready` instead.
- **git push stalls on HTTP/2** from this environment — `git config http.version HTTP/1.1` (already set). If a push hangs with no output, that's it.

## Don't over-trust audit/agent suggestions — temper with context
- Don't `dynamic(..., { ssr:false })` the hero/LCP element (kills LCP + SEO).
- **Image optimization is OFF globally** (`next.config.mjs` `images.unoptimized: true`, Jun 19 2026) — do NOT re-enable it. Every image source is already optimized + CDN-served at a fixed size (our CDN serves pre-rendered WebP; TMDB fallbacks are pre-sized `w500`/`w1280`/`w780` per `src/lib/image.ts`; Google avatars / YT thumbs likewise). The origin optimizer re-downloaded + re-encoded each via `sharp` on the 2-vCPU box and cached the result in `.next/cache/images` with **NO size bound** → it filled the disk and took prod down (the Jun 19 outage; the Jun 10 twin was the unbounded ISR cache). It was previously toggled per-`<Image>` via inconsistent `unoptimized` props — the leak. `prune-isr-cache.js` now also bounds `.next/cache/images` as a backstop, but the real fix is keeping optimization OFF. `next/image` with `unoptimized` still does layout/lazy-load/`sizes` — only the `sharp` resize/reencode is skipped.
- An `h632` profile image is correct for 2× retina (256px container) — not "2.6× oversize"; audits often assume 1× DPR.

See also: `.claude/rules/infrastructure.md` (memory/CPU budget), `.claude/rules/postgres-hydration.md`, `.claude/rules/search-system.md`, `.claude/rules/analytics-system.md`.
