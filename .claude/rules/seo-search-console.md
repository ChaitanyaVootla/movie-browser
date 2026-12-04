# SEO & Search Console (programmatic access + the Google-vs-Bing history)

How to observe and fix search indexing autonomously. Established 2026-07-24
after diagnosing why Google sent ~0 traffic while Bing sent thousands of
clicks.

## Programmatic Search Console access — `scripts/gsc.sh`

- **Auth**: GCP service account `tmbservice@tmbprod.iam.gserviceaccount.com`
  (project `tmbprod`), added as a **Full user** on the domain property
  `sc-domain:themoviebrowser.com`. Key file: **`gcp_service.json` at the repo
  root — GITIGNORED, local-only, never commit, never copy to the box.** If the
  key is missing, ask the user (they hold the GCP console).
- **Node helper (use this on Windows)**: `node scripts/gsc.mjs sitemaps | query
  '<json>' | inspect <url>...` — same API, no python3/openssl. `gsc.sh` fails on the
  Windows dev box (`python3` is the Microsoft Store stub there).
- **Helper**: `scripts/gsc.sh` (bash + openssl + python3, no npm deps):
  `sites` · `sitemaps` · `submit-sitemap <url>` · `inspect <page-url>` ·
  `query '<searchanalytics-json>'` · `token`. Property + endpoints are
  hardcoded to the domain property.
- **What the API can do**: list/submit/delete sitemaps (with real
  fetch/indexed counts), URL Inspection (index status, robots state, last
  crawl, canonical, referring URLs), Search Analytics (clicks/impressions by
  query/page/country/device — up to 25k rows/day, 16 months history).
- **What it CANNOT do**: the "Request indexing" button (no public API — the
  separate Indexing API only accepts JobPosting/BroadcastEvent), property
  settings, users. Those are manual UI clicks.
- **GSC UI gotcha**: a child sitemap showing red **"Couldn't fetch" with a
  blank "Last read" is the PENDING state**, not a failure — the API shows it
  as `isPending: true, errors: 0`. Don't panic-resubmit; check the API first.

## Bing Webmaster Tools

No API key wired yet (Bing has one — worth adding if we automate there).
Bing is fed by sitemaps + **IndexNow** (already implemented since the Jun 10
SEO rollout; `generate-sitemap.js` pings recently-updated URLs on every
nightly regen — e.g. 3,580 URLs on the Jul 24 run); IndexNow also feeds
Yandex/Seznam/Naver. **Google does NOT
consume IndexNow** — Google discovery = sitemaps + links only.
Downstream of Bing's index: DuckDuckGo, Yahoo, Ecosia — fixing Bing fixes
them all. Brave has an independent index with NO submission console. Apple
(Applebot, allowed in robots.txt) powers Siri/Spotlight — no console.

## History: why Google was at ~zero while Bing thrived (Jul 2026 diagnosis)

- Bing (Jul 24): 14.4K pages indexed, ~11.8K clicks/3mo. Google: 72
  impressions/3mo. Config was NOT the problem — robots.txt allows Googlebot,
  sitemaps valid, all 200s.
- Root cause: Google's first-impression crawls hit the June outage streak
  (Jun 10–21 disk-full/5xx incidents) and then the **domain expiry NXDOMAIN
  Jun 28–Jul 1** → host-level crawl back-off; GSC sitemap state stuck at a
  Jun-15 "Couldn't fetch" until manual resubmission (done Jul 24; series +
  static fetched same-day, homepage re-crawled Jul 24, verdict PASS).
- Recovery levers, in order: uptime stability (keep it boring), resubmitted
  sitemaps, Request-indexing the top ~10 pages (manual), **inbound links**
  (Bing's own top recommendation; the real gap for a 100k-URL zero-authority
  catalog — most of it will sit "Discovered, not indexed" on both engines
  until authority grows).
- **Domain auto-renew must stay ON** (Squarespace; expiry 2027-06-28). A
  second NXDOMAIN event would reset all of this recovery.

## Site-quality gotchas (found during the same diagnosis)

- **ADULT CONTENT IS NOINDEX EVERYWHERE — the single most important site-quality
  rule here.** TMDB popularity ranks adult titles/performers absurdly high, and
  the catalog holds ~115k adult movies. Two incidents: the persons sitemap led
  with adult-film performers (Bing flagged 879 URLs "Content quality"), and when
  Google finally started sending traffic (Jul 2026, ~147 clicks/day) it was almost
  ENTIRELY adult long-tail queries landing on adult titles (top page:
  `/movie/58713/scooby-doo-a-xxx-parody`). Left alone that gets the whole domain
  classified adult-oriented and SafeSearch-filtered, capping the mainstream product.
  The decision is: adult pages keep WORKING for direct visitors, they just leave
  search indexes. Current coverage (persons Jul 24-25, movies + series Jul 29):
  - `adult` persisted on `persons` / `movies` / `series` (all `@default(false)`;
    written by hydration from TMDB, plus the person-page write-back,
    sync-popularity, and `backfill-person-adult.ts`).
  - `generateMetadata` emits `robots: { index: false, follow: false }` on adult
    movie / series / person pages — **including every branch of the two catch-all
    routes** (`/discussions` for both, `/discuss/sXeY` for series). Derive `adult`
    from a row the function ALREADY fetches so no dynamic API sneaks in and ISR
    survives.
  - `generate-sitemap.js` gates all three queries (`WHERE adult = false` /
    `IS NOT TRUE`).
  - The `.md` twin layer 404s adult movies/series/persons (`api/md/route.ts`), and
    `queryPopular` in `src/lib/llm/data.ts` filters `adult: false` for
    `/browse.md` + `/topics/*.md`.
  **THE `adult` FLAG ITSELF IS INCOMPLETE — the coverage gap is now the leak
  (Aug 2 2026).** Everything above keys off TMDB's `adult` boolean, and TMDB
  marks hardcore/"XXX" catalogue entries while MISSING the softcore/erotica long
  tail. When Google finally started sending traffic, the pages it actually ranked
  were the missed ones: `New Female Secretary` (popularity 7.5), `Leggings Mania`,
  `Madame Aema`, `Kissing My Sister` — all `adult = false`, all serving
  `index, follow`, against queries like "sex racecourse" / "american milf movie".
  Second signal: the TMDB **keyword** join (`scripts/backfill-adult-keywords.ts`,
  dry-run by default, `--revert` to undo). Setting `adult = true` needs no other
  code change — noindex, the sitemap gate, `notAdult()` and the `.md` 404s all
  read this one column — and it propagates on its own (ISR ~1h, CDN ~2h, sitemap
  on the nightly cron).
  **APPLIED to prod Aug 2 2026: 4,578 movies + 15 series.** Verified end-to-end
  after the run — flagged pages serve `noindex, nofollow`, `.md` twins 404,
  `/search.md` no longer surfaces them, they are gone from every sitemap, spared
  and mainstream titles still serve `index, follow`, and a re-run reports 0 rows.
  **Residual the keyword signal CANNOT reach:** titles with no TMDB keywords at
  all (`Kissing My Sister`, `Madame Aema` are the known examples from the GSC top
  pages). Closing those needs a different signal — company-transitive propagation
  from known adult studios is the most promising untried idea; cast-transitive was
  measured and is weak.
  **THE PURGE WORKED, AND THE CLICK COLLAPSE IS THE PROOF — do not misread it as a
  regression (verified Aug 17 2026).** GSC clicks/day ran 147 → 620 → 496 → 262
  (Jul 27–30) then fell off a cliff to 14 (Jul 31) and have sat at **1–3/day ever
  since**, with average position moving 29 → ~50. That looks alarming until you pull
  the dimensions: the peak's top queries were `michèle montfort`, `babes illustrated
  6`, `american milf movie`, `beauty salon service 6`, `레즈비언 부부의 아내 불륜`, and its
  top pages were `/movie/58713/scooby-doo-a-xxx-parody`, `/movie/1190586/leggings-mania`,
  `/movie/42019/taboo`, `/movie/1033051/revenge-porn-pain-of-love`. **That traffic was
  the thing we deliberately de-indexed.** Losing it was the intended outcome, and any
  future "Google traffic dropped" investigation must check the query/page mix for the
  peak window BEFORE hunting for a technical fault. Confirmed at the same time that
  nothing technical is broken: URL Inspection returns `Submitted and indexed` /
  verdict PASS / robots ALLOWED / pageFetch SUCCESSFUL on `/`, `interstellar` and a
  mainstream kids title; all 13 sitemaps report 0 errors and are being re-fetched;
  Googlebot gets HTTP 200 through Cloudflare on `/`, detail pages, `robots.txt` and
  `sitemap.xml`, **including with the desktop-Googlebot `Accept:` that contains
  `text/markdown`** (the Aug 2 regression class — still fixed post-cutover); and
  Googlebot logged 57,088 origin views/24h. **Sitemap `indexed: 0` is Google's
  deprecated field — never read it as a coverage signal**; use URL Inspection.
  The real remaining gap is authority, not indexing: current impressions (~200/day)
  are dominated by machine-shaped quoted-phrase queries (`"how to get lost in your
  own room" park jaehyun runtime`), so genuine human organic is ~nil.
  **A cheap signal for the keyword-less residual, spotted in the same pass:** the two
  unflagged titles still serving `index, follow` and still ranking for adult queries
  (`/movie/265164/wide-open-marriage`, `/movie/1214089/funseekers`) both have
  **`kw = 0` AND `revenue = 0` AND `budget = 0` AND popularity ~1**. Zero keywords is
  what makes them unreachable by `backfill-adult-keywords.ts`, but that same zero is a
  candidate feature — combined with the existing commercial-footprint guard it would
  cost little precision. Sample it before trusting it, exactly as with any keyword.
  - **Keyword choice is the entire design; adult-ADJACENT keywords are dominated
    by mainstream cinema.** Verified false positives, do NOT add:
    `prostitution`/`prostitute` (Taxi Driver, Poor Things), `sex comedy`
    (American Pie), `bdsm` (Fifty Shades), `erotic thriller` (Basic Instinct,
    The Handmaiden, Babygirl), `sexploitation` (The Human Centipede 2),
    `erotic movie` (Room in Rome, Below Her Mouth — arthouse),
    `pornography`/`porn industry` (documentaries ABOUT the industry), and the
    trap: plain **`hardcore` is hardcore PUNK MUSIC** (Downeast Hardcore, TERROR,
    gabber fanzines — 5-6 of its 7 titles are FPs). Only `softcore` (4,583) and
    `porn parody` (7) survived sampling. **Sample any new keyword at the top of
    the popularity range AND deep into it before trusting it.**
  - **Certifications are NOT usable**: `18+` (4,411) and `R18+` (2,891) are
    routinely given to violent mainstream films, and even `NC-17` (524) covers
    Requiem for a Dream / Shame. A cast-transitive signal (share of
    `persons.adult` in the credits) was measured and is WEAK — most leaking
    titles have zero adult-flagged cast.
  - **The commercial-footprint guard is what makes even `softcore` safe.** Of
    4,589 candidates exactly **14** report >$1M revenue or budget, and those 14
    are precisely the ones that must stay indexed — `Striptease` (1996, $113M,
    an outright FP), `Nymphomaniac` Vol. I/II, Russ Meyer (`Vixen!`,
    `Supervixens`), Tinto Brass, the 1974/2024 `Emmanuelle`. Porn catalogue
    entries essentially never carry a reported budget or revenue; theatrical
    releases do. Costs ~0.3% coverage, removes the whole embarrassing-mistake
    class. The script prints every title it spares rather than silently dropping.
  **Never add a title- or person-shaped SEO surface without the adult filter.**
  What IS already safe: every TMDB call passes `include_adult: "false"` explicitly
  (`services/tmdb.ts` search/discover, `lib/discover.ts` `DEFAULT_DISCOVER_PARAMS`),
  so `/browse` + `/topics/*` — both TMDB-discover-backed — never list adult titles.
  **LINK surfaces are covered too, since Jul 30 2026** — noindex alone only stops
  indexing; the internal links kept Googlebot spending its throttled crawl budget
  on the ~115k adult long tail instead of the mainstream catalog. Shared predicate
  `notAdult(alias)` (`src/server/db/postgres/adult-filter.ts`) is wired through
  EVERY raw-SQL discovery query: `fts-search.ts` (titles + people, prefix + full),
  `fuzzy-search.ts` (movie/series/person legs, `findExactMatch`,
  `getSpellingSuggestions`), `semantic-search.ts` (both `*ByEmbedding` + both
  `findSimilar*`), `smart-discover.ts` (the detail-page Similar module). Plus
  Prisma `where: { adult: false }` on `getCollectionFromPostgres` and the
  exported-but-unwired `getPopular*`/`search*InPostgres` helpers (list AND count,
  since popularity DESC surfaces adult first). Person filmographies drop adult
  credits via `isNonAdultCredit` in `src/types/client-props.ts`, applied **before
  the slice** or dropped credits silently eat slots — TMDB's person-credit
  endpoints accept no `include_adult`, and a filmography click is the likely route
  by which adult rows got hydrated into PG at all.
  `src/server/db/postgres/adult-filter.test.ts` (9 tests) pins the SQL text; a
  regression there is invisible to typecheck.
  **GOTCHA**: `notAdult()` is for `$queryRawUnsafe` string-built SQL ONLY — inside
  a `$queryRaw` TAGGED template an `${…}` becomes a bind PARAMETER, not SQL, so
  those queries must spell the predicate out inline.
  Still-open (deliberate): `/search.md` still returns adult titles, and the
  TMDB-sourced `/similar` + `/recommendations` endpoints accept no `include_adult`
  so they follow TMDB's own policy. The `include_adult` field on `DiscoverParams`
  is dead code (`toTMDBParams()` never reads it) — safe to delete someday.
- **DISCUSSION SUB-PAGES ARE ROBOTS-DISALLOWED (Aug 3 2026) — and that is a
  temporary answer to an empty feature, not policy.** Every title has a
  `/discussions` page and every episode a `/discuss/sXeY` page: **~1.2M+ URLs**
  (1.07M movies + 141k series + episodes) against **exactly 1 published comment
  site-wide**. The day Googlebot was unblocked they became **41% of its crawl and
  29% of ALL origin-reaching requests**, and since each is a full SSR render that
  writes an ISR entry, they churned ~32k of 322k cache entries per hour against a
  cache pinned at its cap — evicting the pages real users hit (confirmed-human p50
  TTFB 354ms → 858ms). Two fixes shipped together, and the distinction matters:
  - `robots.txt` `Disallow: /*/discussions` + `Disallow: /*/discuss/` — this is the
    part that saves crawl budget and CPU. **`noindex` does NOT**: Google must crawl
    a page to see it.
  - `noindex, follow` on EMPTY threads in all three `generateMetadata` functions
    (movie `/discussions`, series `/discussions`, series `/discuss/sXeY`). This is
    the durable, self-correcting half — a thread becomes indexable again the moment
    it has one published comment — and it is what makes lifting the `Disallow`
    safe later. **Lift the Disallow when discussions carry real content.**
  - The cross-catalog hub `/discussions` is deliberately still crawlable
    (`/*/discussions` needs a second slash, so it does not match). Verified the
    patterns against Google's prefix+wildcard semantics over 13 paths before
    shipping — a robots wildcard that over-matches can silently de-index the site.
- **`DiscussionForumPosting` — never mark up an empty thread (Jul 30 2026: 241
  invalid items, 0 valid).** Two GSC criticals, one root cause: the schema was
  built as `headline` + a nested `comment[]` with no content of its own, and was
  emitted even on threads with ZERO comments. Google models a thread as *the
  opening post IS the posting* (its own `text`, `author`, `datePublished`) with
  replies as `comment`. Fixed by the single helper
  `discussionForumPosting()` in `src/lib/seo/jsonld.ts` (used by all three
  surfaces — movie `/discussions`, series `/discussions`, per-episode
  `/discuss/sXeY`): it returns **null when there are no published roots** and the
  callers render no `<script>` at all. `datePublished` now comes from the opening
  post's `createdAt` — it was previously the movie release / episode air date,
  which is both frequently null (the "Missing field datePublished" error) and
  semantically wrong. Only ever pass the anon-visible tier (spoiler-gate
  invariant). 4 tests in `src/lib/seo/jsonld.test.ts` pin both rules — this bug
  class is invisible to typecheck. Per-episode pages are the highest-volume
  discussion surface, so empty episode shells were most of the 241.
- Audience is **GLOBAL** (US #1, then SE Asia; IN ≈ 4% of real sessions) —
  do not IN-first any SEO/content/share decision. (Corrected in the roadmap
  spec 2026-07-24 — the old "IN-heavy" line was wrong.)
- **Sitemaps are now chunked at 10k URLs, and the 50k single file was the reason
  Google never fetched it (resolved Aug 2 2026).** `sitemap_movies.xml` sat at
  EXACTLY the 50,000-URL protocol cap (6.1MB) with `isPending: true,
  lastDownloaded: NEVER` for 8 days across two submissions, while the smaller
  siblings (series/persons 25k, static 67) all fetched. Ruled out first: the file
  (200, well-formed `application/xml`, exactly 50,000 `<url>` elements, clean
  closing tag — fetched AS Googlebot and parsed) and host-level crawl back-off
  (the index re-fetched within minutes of a resubmit). After splitting to
  `SITEMAP_URLS_PER_FILE=10000`, **`sitemap_movies_2/_3` were fetched within
  minutes** and reported 10,000 URLs each. Don't sit on a protocol maximum.
- **TWO traps that came with chunking — both cost real debugging:**
  1. **Next enumerates `public/` at BOOT**, so any sitemap file the nightly cron
     creates with a NEW name 404s until the server restarts. Confirmed live: every
     `_2.._5` chunk served Next's 404 page while the pre-existing
     `sitemap_movies.xml` was fine; `pm2 reload next` fixed all at once. Left
     alone this is WORSE than the oversized file — the index would advertise 404s.
     `generate-sitemap.js` now snapshots filenames before writing and reloads Next
     only when a genuinely new one appears (no-op on the normal nightly run, since
     chunk counts are stable). If you ever move sitemap writing, keep this in mind
     or serve them from a route handler instead (no boot enumeration).
  2. **Sitemaps were NOT edge-cached.** The `next.config.mjs` public-dir
     Cache-Control rule names `robots.txt` but not `sitemap*.xml`, so they served
     `public, max-age=0` and every poll by Google/Bing/Yandex/Seznam/IndexNow was
     a full multi-MB origin transfer off the 2-vCPU box (`x-cache: Miss from
     cloudfront` on the 6.1MB file). Now `max-age=300, s-maxage=21600` — 6h, not
     the neighbours' 24h, because the generator rewrites them nightly.
- Meta descriptions: Bing flags many as too short — open item.
- AI answer engines: `OAI-SearchBot` + `ChatGPT-User` allowed (ChatGPT search
  can cite us); `PerplexityBot` is steered to the `.md` twins + Spotlight HTML
  in robots.txt and out of Caddy `@heavybots` since Dec 3 2026 (was blocked in
  the cost era). **A 403 `Your request was blocked.` on a curl with a PerplexityBot UA is NOT
  the real bot being blocked**: it is Cloudflare's managed rule "Block AI
  training crawlers for Bot Preference Sync disallow" (`ai_training: disallow`)
  firing on an unverified client; the genuine `Mozilla/5.0 (compatible;
  PerplexityBot/1.0; …)` got 200s the same day (Cloudflare GraphQL grouped by
  `userAgent` + `edgeResponseStatus`). `/browse?…` variants are disallowed for
  every group since the same date (one shell, each query an edge MISS;
  Claude-SearchBot fetched ~10.7k/day);
  ClaudeBot/GPTBot training crawlers stay blocked (see cdn.md + robots.txt).

## ShapBot steered to the `.md` layer (Nov 24 2026)

ShapBot (Parallel Web Systems' AI web-search API crawler, documented to honour
`User-agent: ShapBot`) reached ~21k req/hour over ~100k DISTINCT HTML paths, i.e.
almost every hit a cold SSR render + ISR write: origin renders doubled (18k → 35k/h)
and the ISR cache churned 20%/hour (the Aug 3 thrash mark was 10%). `robots.txt`
now has a ShapBot group: restated discussion Disallows, `Allow: /llms.txt`,
`/search.md`, `/*.md$`, `/*.md?` (robots match path+query, so `$` alone misses
`?page=`), then `Disallow: /`. Validated against RFC 9309 longest-match over 34
paths. Purge `/robots.txt` in Cloudflare after deploying a robots change (it is
edge-cached 24h). **Trade-off:** `.md` twins send `X-Robots-Tag: noindex`, so if a
steered AI crawler honours noindex we also leave its index. That is why
ExaSearchBot (~3k/h, follows the Googlebot group) was NOT steered. If AI-engine
indexing matters, scope the header to `googlebot:`/`bingbot:` (or send a
`Link: <html>; rel="canonical"` header instead) before steering more bots there.
Check the effect: ClickHouse `page_views` by `user_agent LIKE '%ShapBot%'` split
by path ending in `.md`.

## Sep 2026 status — Google has cut the crawl; Bing/DDG is the channel (audit Sep 9 2026)

Measured one hour after the Sep 3–9 outage (six days of Cloudflare 52x, ~810k
failed edge requests — see memory `prod-outage-oom-network-sep03`). Read this before
interpreting any GSC number:

- **Clicks have been 0–2/day since Aug 6** (the adult purge removed the only traffic
  Google sent). Impressions ~700–1,000/day are ~90% ONE query, `bekir aksoy`
  (Turkey, 7.8k impressions, pos 1.1) — so "average position 1.3" is an artefact of
  a single person page, not a ranking signal. Always pull the query dimension first.
- **Googlebot origin hits collapsed Aug 25→28 from ~95k/day to 449–715/day, BEFORE
  the outage.** Verified it is real, not a relabel or a fault: `positionCaseInsensitive
  (user_agent,'Googlebot')` matches `bot_type='googlebot'`; no commits or deploys after
  Aug 18; mainstream pages serve `index, follow` + self-canonical (Google agrees on the
  canonical); robots ALLOWED; `www`/`beta` 301 to apex; Cloudflare `fight_mode` off,
  `browser_check` off, `crawler_protection` disabled; Googlebot-UA fetches through
  Cloudflare return 200. Only GSC → Settings → Crawl stats (UI only) can show Google's
  side. Treat it as Google's quality/crawl-budget decision on a ~800k-thin-page,
  outage-scarred domain. The 5-day 52x wall will deepen it; expect no Google recovery
  without authority (inbound links) — the Jul 24 diagnosis still stands.
- **URL Inspection Sep 9:** `interstellar` and the top-impression person page =
  "Crawled - currently not indexed" (last crawl Jul 26/27 — Interstellar was
  "Submitted and indexed" on Aug 17 and was dropped WITHOUT a recrawl); `inception`,
  `game-of-thrones`, `frankenstein` (2025) = **"URL is unknown to Google"** despite
  being in the sitemaps (`sitemap: []` on every inspected URL). Homepage indexed,
  last crawl Aug 12.
- **Sitemaps after an outage:** 8 of 13 children gained `errors=1` from fetch
  attempts that hit 52x; `lastDownloaded` keeps the last SUCCESSFUL fetch, so the
  counts look contradictory. Resubmitting the index (`scripts/gsc.sh submit-sitemap`,
  204) is the right nudge here — the "don't panic-resubmit" rule above is for the
  pending state, not for a real fetch failure.
- **What actually brings humans:** confirmed-human referrers over 15 days were bing
  148, duckduckgo 64, direct 31, yahoo ~23, brave 10, chatgpt 3, google ≈ 0; the
  is_bot=0 pool sees ~100 Bing + ~90 DDG referred sessions/day (DDG/Yahoo/Ecosia are
  Bing-fed). bingbot resumed within the hour of recovery. Measure outage recovery on
  Bing, not GSC.
- **AI answer engines are the biggest crawlers now**, at the origin (Aug 20 – Sep 2):
  meta-webindexer 80–173k/day, Claude-SearchBot 47–72k/day, Applebot ramping
  0.5k→22k/day, OAI-SearchBot 0.3–2.8k, ChatGPT-User ~130; `.md` layer 27–99k
  hits/day. Cloudflare `bot_management.ai_bots_protection` reads `"block"` yet none of
  these are blocked — it is inert for them; neither fix it nor credit it.

## Nov 25 2026 status — Google has effectively dropped the site; Bing family is the channel

Measured with Search Console + Cloudflare GraphQL + ClickHouse:

- **GSC 30 days: 5 clicks, ~40 impressions.** Every sitemap is fetched with 0 errors
  (100,067 URLs submitted). URL Inspection: `/` indexed (crawled Nov 22);
  `interstellar`, `matt-damon`, `/browse` = "Crawled - currently not indexed" with last
  crawl **Jul 26 / Aug 5** (never re-crawled); `inception`, `breaking-bad`,
  `rings-of-power`, `/topics` = "URL is unknown to Google". Nothing technical blocks it
  (robots ALLOWED, self-canonical, 200s). It is Google's quality/trust decision.
- **Googlebot at the EDGE (Cloudflare, all of it, not just origin): 100-210 req/day**
  vs bingbot ~7,800/day (~40-70x). 30% of Googlebot's requests were 404s, and ~25% of
  its origin hits were **legacy pre-2026 URLs** (`/movie/Airheads/13595`,
  `/person/Dominic%20Raacke/32822`). Those now 308 to the canonical URL
  (`LEGACY_NAME_FIRST_RE` + `legacyPersonPath` in `media-resolver.ts`, pinned in its
  test) instead of 404ing, so the old URLs' signal passes to the new ones. The other
  404 class is old root-level TMDB image paths (`/<hash>.jpg`), not worth redirecting.
- Google also asks for `sitemap_series_4.xml` / `sitemap_persons_4.xml` from an older,
  larger generation; they 404. Harmless (not in the index), noted so nobody chases it.
- **Our referrer numbers are an undercount, worst for popular pages.** Page views are
  logged at the ORIGIN; a Cloudflare HIT never reaches it, so a search visitor landing
  on a cached page is not logged with that referrer. Of the confirmed-human sessions
  over 10 days, 8.9k had our own domain as the FIRST referrer. Browser-side landing
  attribution (`src/lib/analytics/landing.ts`, its own `landings` table so it never
  counts as an interaction) fixes this; live since Nov 25 2026. Query:
  `SELECT ref_kind, uniq(session_id) FROM analytics.landings GROUP BY ref_kind`.
- Confirmed-human (web-vitals beacon) sessions by first referrer, 10d: bing 452,
  duckduckgo 264, yahoo 96, brave 45, chatgpt 20, google 1. Same edge bias applies to
  all of them, so the ratio stands: Google sends ~nothing.
- SERP titles were 67-90 chars; now budgeted to 60 (`watchTitle`,
  `src/lib/seo/meta-title.ts`).

## Dec 4 2026 — Spotlight pages: live, in the sitemap, unknown to Google

- All Spotlight surfaces serve 200 + `index, follow` + self-canonical, and
  `sitemap_static.xml` lists 231 of them (`/spotlight`, 3 universe, 24 year, 120
  country, 83 language). But Google had last read that file on Nov 28, when it held
  67 URLs, so URL Inspection said **"URL is unknown to Google"** for every one.
  Resubmitted with `node scripts/gsc.mjs submit-sitemap <url>` (added that day; 204 =
  accepted) and Google re-read it within seconds (298 URLs). **After adding a new
  family of URLs to a sitemap, resubmit it.** Google polls rarely for this domain.
- **The `landings` table's `google` bucket is 100% fleet.** Every one of 2,004
  `ref_kind='google'` landings over 9 days carried the same `Chrome/158` desktop UA
  (a Chrome major that does not exist yet). Same UA on the `page_views` rows with a
  google.com referer. Real Google-referred humans ≈ 0, which matches GSC. Group by
  UA before reading any referrer count, landings included.
- Spotlight views have their own page types since Dec 4 2026: `spotlight`, `universe`,
  `year`, `country`, `language` (`SPOTLIGHT_PAGE_TYPES` in
  `src/lib/analytics/page-type.ts`). Rows written before that deploy say
  `page_type='other'`; for those, select by path (`/spotlight%`, `/universe/%`,
  `/year/%`, `/country/%`, `/language/%`).

## Monitoring recipe (do this when asked about SEO health)

1. `node scripts/gsc.mjs sitemaps` (or `scripts/gsc.sh`) — all fetched?
2. `scripts/gsc.sh query '{"startDate":"<30d ago>","endDate":"<today>","dimensions":["date"]}'`
   — clicks/impressions trend.
3. `scripts/gsc.sh inspect <a-top-movie-url>` — spot-check coverageState.
4. Bing side: user checks Bing Webmaster UI (no API wired yet).
5. Cross-check real referral traffic in ClickHouse (`page_views.referer`
   LIKE '%google%' / '%bing%', is_bot=0, non-CloudFront UA).

See also: `.claude/rules/cdn.md` (robots.txt/edge behavior, bot shed),
`.claude/rules/performance.md` (crawler-load history), `public/robots.txt`
(tiered bot policy), `scripts/generate-sitemap.js` (quality gates, lastmod
policy, chunking).
