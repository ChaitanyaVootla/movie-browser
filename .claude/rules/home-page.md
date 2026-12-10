---
paths:
  - "src/app/page.tsx"
  - "src/components/features/home/rows/**"
  - "src/server/services/home-rows.ts"
  - "src/components/features/home/**"
  - "src/components/features/media/viewer-state.ts"
  - "src/components/features/media/viewer-marks.tsx"
  - "src/server/actions/home-picks.ts"
---

# Home page

Rebuilt 3 Dec 2026 on branch `feat/country-language-pages` (not yet in prod). The
design rules (order, chapters, card rules, fact lists vs our picks, section
recipes, click model) are in `DESIGN.md` → Home page. This file is the
engineering side.

## Files

| What | Where |
|------|-------|
| The page | `src/app/page.tsx` (ISR, 4h) |
| Data: one function, every call wrapped; the signed-in top-up | `src/server/services/home-rows.ts` (`getHomeRowsData`, `getPickTopUp`) |
| Shapes / counts | `rows/types.ts` (`HomeTitle` fits `TileTitle`), `rows/limits.ts` (EVERY count: candidates, send/show, top-up thresholds) |
| **Card primitives** | `rows/cards.tsx`: `PosterTile`, `BackdropTile`, `TitleImage`, `TitleLogo`, `ServiceLogo`, `PERSONAL_TILE`; `rows/art.ts` (pure): `TileTitle`, `artSources`, `toPreviewItem` |
| **The viewer's state (site-wide)** | `media/viewer-state.ts` (`useTitleViewerState`, `useViewerHistory`); `media/viewer-marks.tsx` (`ViewerMarks`, `PersonalChip`); pure definitions in `lib/features/seen.ts` (`seenState`, `isDislikedRating`) |
| Our picks per viewer | `rows/use-viewer-row.ts` (`useViewerDecision`, `useViewerRow`, `usePickRow`), `rows/picks-top-up.ts` (`usePicksTopUp`, one POST per page view), `src/server/actions/home-picks.ts` (`getHomePickTopUp`), floors in `rows/viewer-filter.ts` |
| Server-safe sections | `rows/rows.tsx` (`HomeChapter`, `HomeBand`, `TopTen`, `TheaterMarquee`, `ReleaseCalendar`, `Billboards`, `PeopleRow`, `Anniversaries`) |
| Client sections | `rows/rich-cards.tsx` (`LandscapeDetails` = Streaming now, `ExpandingRow`, plus `Availability`, `Ratings`, `CastLine`, `Actions`), `rows/daily-pick.tsx` (`DailyPick`, `usePickOrder`), `rows/just-added.tsx`, `rows/trailer-*.tsx` |
| The viewer's own rows | `home/personalized-sections.tsx` (`ContinueWatchingSection` = Up Next + continue-watching via the pure `home/continue-selection.ts` `continueItems`, which drops only a series already in Up Next and KEEPS watched titles: opening a service again is a rewatch, owner decision Dec 7 2026; `RecentVisitsSection`), `home/up-next-section.tsx` (`useUpNext`, `upNextTile`; `UpNextSection` is the Library page's), `home/rewatch-section.tsx`, `home/for-you/**` |
| Tests | `rows/{cards,art,pick,viewer-filter,use-viewer-row,daily-pick,actions,trailer-state,trailer-theater}.test.*`, `home/{continue-selection,rewatch-section,for-you-section,topic-pills}.test.*` |
| Quality floors (shared with title pages' Similar rows) | `src/lib/picks/quality.ts` (re-exported by `rows/viewer-filter.ts`) |

## Data rules

- **TMDB through the shared cache, plus two read-only database calls**: the AI
  one-liners (`getTitleHooks`) and the ratings of the films shown large
  (`getCachedMovieRatingsBatch`). Both fail open. No AI runs here.
- **Call budget, cold render** (once per 4h revalidation, all cached): 8 list
  calls (trending all/movies/tv/people, now playing, upcoming, streamable page 1,
  service list), up to 41 title-detail calls (one per film, shared across
  sections), 12 series-logo calls, up to 5 service lists, 6 anniversary lists, the
  trailer picker, and the 2 database reads. Do not add a call per card.
- **The signed-in top-up** (`getPickTopUp`, via the POST action): 3 cached list
  calls (pool pages 2 to 4), at most 18 cached detail calls (14 asked + 4 margin
  for the floor), the same 2 read-only database reads. No AI, no writes. It runs at
  most once per page view, only for a signed-in viewer whose pick card has fewer
  than 5 unseen films or whose Streaming now has fewer than 6, and only after
  hydration. The client sends the exclusions (watched + disliked movie ids and the
  ids the page shows), so the server makes no per-viewer read; guests get `[]`.
  **Failure is not "nothing left"** (regression found Dec 3 2026: the old code
  turned a timeout or an error into an empty answer, so during a DB-tunnel drop or a
  dev recompile the pick card was silently deleted for a signed-in viewer who had
  seen the day's films). Now: each attempt has a 10s deadline (`TOP_UP_DEADLINE_MS`),
  one automatic retry after 2s (`TOP_UP_RETRY_MS`), a late answer is still taken,
  and after two failures the status is `failed` (not `done`). A failed section keeps
  what it has (the unseen day's films; Streaming now falls back to the default row)
  and the NEXT mount retries (`usePicksTopUp` resets `failed` to `idle` on mount);
  only a real answer with nothing unseen removes the card. A `done` answer is reused
  across client navigations in the session.
- **`data-pick-state`** on the pick card's `<section>` and Streaming now's wrapper
  tells which path ran: `default` (guest / server HTML / before hydration),
  `filtered` (enough unseen), `pending` (top-up in flight; the pick card is held
  invisible only when the day's pick itself is seen), `topped-up`, `exhausted`
  (answered, nothing unseen: the section goes, its empty wrapper stays with the
  attribute and `hidden`), `failed` (two failed attempts; keeps what it has).
  Pinned by `daily-pick.test.tsx` (reject, timeout, retry, fewer than needed,
  navigation back, remount after failure) and `use-viewer-row.test.tsx`.
- **Where to watch and "in theaters" are for `SSR_RENDER_COUNTRY`** (India).
- **Tonight's pick** is the popular streamable films (TMDB discover, page 1, over
  the floor), the ones rated 7+ when there are three, indexed by the day of the
  year; five candidates (`PICK_CANDIDATES`).
- **Trailers** carry `trailerTitle` and `publishedAt` through to the queue
  ("Official Teaser 2", a "New" marker for 14 days via `isNewTrailer` + `useToday`).
- **TMDB's trending people include adult-film performers its `adult` flag
  misses**: keep only people known for a title with 1,500+ votes.
- **No clock in render**: `ssrDay` + `useReleaseInfo` / `useToday`.
- **Every call is `safe()`** (failure or 6s → its fallback; one stalled request
  empties its own section).

## Images

- `TitleImage` walks a source list and falls back on `onError` AND on a failure
  before hydration (`useMissedImageError`); with nothing left it renders nothing.
- Which file (`artSources`, tested): posters CDN `poster.webp` then TMDB w342;
  large backdrops CDN `backdrop.webp` then TMDB w1280; small backdrops (≤480px)
  TMDB w780 first (a third of the CDN file's bytes) then the CDN; Coming soon uses
  TMDB only (`source="tmdb"`: the CDN rarely has unreleased titles yet, so a
  CDN-first card would fail once per card). Logos, service logos, cast and people
  portraits are TMDB only (no CDN copy).
- TMDB art is always an `<img>` (never a CSS background). Every `<img>` is
  `loading="lazy" decoding="async"` (React 19 hoists eager server `<img>`s into
  preloads that compete with the hero).
- `Actions` mounts `TitleActions` only near the screen (`useNearViewport`).

### The hero gets the connection to itself until `load` (Dec 3 2026)

Measured on production with Lighthouse using APPLIED throttling (`--throttling-method=devtools`,
slow 4G + 4x CPU), not the default simulation: the hero backdrop (133 KB) was
requested at 0.75 s and took **13 s** to arrive, LCP 13.8 s, because ~2.7 MB of
other art downloaded beside it: the hero's slides 2 and 3 (~370 KB of backdrops
and logos, high priority, at the same instant) and ~1.2 MB of section art. On a
slow connection Chrome fetches `loading="lazy"` images 1,250 to 2,500px ahead of
the screen, so "lazy" did not keep the section art out of the first load.
- **`useAfterPageLoad()`** (`src/hooks/use-after-page-load.ts`): one shared
  `load` listener, true at `load` or after `LOAD_CAP_MS` (15 s) at most; `false`
  on the server and during hydration (`useSyncExternalStore` server snapshot).
- **The hero** mounts slide 0 only (plus a slide the viewer navigates to) until
  then, and does not auto-advance before its neighbours are mounted.
- **`DeferArtUntilLoad`** (`home/defer-art.tsx`) wraps everything below the hero
  in `page.tsx`. Inside it `TitleImage`, `TitleLogo` and the trailer stage still
  render `BLANK_IMG` (a 1x1 GIF data URI: no request, alt text kept, so link names
  and crawlers still read the title) until `load`. Outside it (diary, title
  pages) nothing changes: the context defaults to off.
- **Any new art below the hero must defer too.** The first pass missed the
  Spotlight panels (server component, own `<img>`/`next/image`): the applied
  mobile run still showed their wall art and card stills, ~250 KB at HIGH
  priority, starting at 3.9 s inside the hero's 7.8 s download. A server
  component uses `DeferredImg` (`layout/deferred-img.tsx`, a client `<img>` that
  reads the same context) instead of becoming a client component. Check a run's
  `network-requests` for images that start before the LCP image ends.
- After the first fix: LCP 13.8 s → 8.8 s (applied slow 4G, Dec 3 2026). The hero
  LOGO for Avengers: Doomsday is a 197 KB webp, larger than its backdrop, and is
  preloaded with slide 0; logo files on the image CDN are not size-capped.
- Server HTML of `/` after the change: 167 stand-ins, one hero slide, 2 image
  preloads (was 4). Pinned by `cards.test.tsx` and `hero-carousel.test.tsx`.
- **Measure with applied throttling.** Lighthouse's default (simulated) mobile run
  reported LCP 11.4 s as "render delay" and pointed at JavaScript; the applied
  run showed the image itself downloading for 13 s. The simulation extrapolates
  from an unthrottled trace and can blame the wrong phase.

## The viewer's own state (hard invariant: nothing personal in the HTML)

- The page is ISR and edge-cached. No `auth()`/`headers()`/`cookies()`/`searchParams`
  in its render tree. `useTitleViewerState` / `useViewerHistory` return nothing
  until `useMounted()` AND the store's `isHydrated` (on a client navigation
  `useMounted` is true at once, so there is no extra render there).
- `ViewerMarks` goes DIRECTLY AFTER the art image in a `relative overflow-hidden`
  box: its grey is a `backdrop-filter` overlay, so it greys the picture and not the
  scrim, logo or text that follow; its marks layer is `z-20 pointer-events-none`.
- Pinned by `cards.test.tsx` and `daily-pick.test.tsx` (`renderToString` with a
  hydrated store: no `data-personal`, no `data-viewer-seen`).
- **Checking it in the browser without signing in** (Turbopack dev): register a
  probe module through `TURBOPACK.push([chunkPath, id, factory])`, start it with
  `TURBOPACK.push([chunkPath2, { otherChunks: [], runtimeModuleIds: [id] }])`, and
  `ctx.i("[project]/movie-browser/src/stores/user.ts [app-client] (ecmascript)").useUserStore.setState(...)`.

## Traps found consolidating (Dec 3 2026)

- **A hover-preview wrapper collapses a card sized by `h-full`.** `HoverCardWrapper`
  renders a plain `div`; a card inside it with `h-full` had a 0px-tall parent
  ("Also tonight" rendered an empty panel). The primitives put the sizing classes
  on the OUTER element (the wrapper when there is one) and the card fills it.
- **An aspect-ratio box sized by percentage height has no intrinsic width.** A
  `flex-none` panel of `h-full aspect-[2/3]` posters measured 0 wide, and a
  `flex-1` neighbour took the row (the pick's backdrop shrank to a sliver at
  1920px). Give such items an explicit width (`w-[212px]`) and let the height follow.
- **A section held for a network answer needs a deadline AND a distinct failure
  state** (`TOP_UP_DEADLINE_MS`, status `failed`): during a dev recompile the action
  hung and the pick card stayed invisible; the first fix (deadline → empty answer)
  then deleted the card on every transient failure.
- **Importing a `"use server"` module from a client hook pulls `next-auth` into
  every test of every component above it.** `picks-top-up.ts` imports the action
  lazily (`import()`), which also keeps it out of the guest bundle.

## Moving trailers: what YouTube allows

- There are no GIF or video files to fetch. The Data API returns no video bytes,
  YouTube's own animated hover previews (`i.ytimg.com/an_webp/…`) need signed
  URLs (404 without one, checked 3 Dec 2026), and downloading a trailer breaks
  YouTube's terms.
- **The embed, muted** (`youtube-nocookie.com/embed/{id}?autoplay=1&mute=1&controls=0&loop=1&playlist={id}`)
  is real video and allowed. It costs a player (about 1MB of script), so mount
  ONE, after intent, and hide it for about 2.8s after `load`: a muted autoplay
  shows YouTube's title bar and centre controls for its first two seconds, and
  `pointer-events: none` does not stop that.
- **Three stills exist for every video**: `i.ytimg.com/vi/{id}/{mq,hq,sd,maxres}{1,2,3}.jpg`
  (about a quarter, half and three quarters in). Cross-fading them reads like a
  GIF for about 50KB. Used in the lab (`trailer-bits.tsx` there), not on the home
  page. The same-origin proxy (`/yt-img`) only allows `[0-3].jpg` today.

## The trailer queue (click to switch, Dec 3 2026)

- **No hover selection, by owner request.** The old strip switched trailers after
  a 220ms mouse dwell, so moving the cursor across it lost the trailer being
  watched. `trailer-state.ts` has no hover action at all; the test
  (`trailer-theater.test.tsx`) fires pointer/mouse enter and over and checks the
  selection holds. Keep it that way.
- **The queue is an ARIA listbox with MANUAL selection**: one tab stop (roving
  tabindex), arrows (both axes, the queue is horizontal or vertical by width) and
  Home/End move focus only, Enter/Space (the `<button role="option">`'s own click)
  select. Selection-follows-focus would switch the player on every arrow press.
- **Sound follows the viewer across a switch** (playlist model): the player is
  keyed by the video, so the old iframe unmounts and the new one mounts with sound
  in the same commit. Still ONE iframe; the test pins it.
- **Scroll the strip, not the page**: `revealInList` uses `scrollBy` on the list.
  `scrollIntoView` on a queue item also scrolls the window, which fought the
  phone-only "bring the stage into view" scroll. Focus moves with
  `focus({ preventScroll: true })` for the same reason.
- **Tailwind v4 sorts `min-[1600px]:` BEFORE `lg:`** (px arbitrary vs the rem theme
  breakpoint), so a `min-[1600px]:grid-cols-…` silently lost to `lg:grid-cols-…`
  at every width. Write wide breakpoints in rem (`min-[100rem]`, `min-[112.5rem]`)
  next to `lg:` classes for the same property.
- The "up next" panel's list is `absolute inset-0` inside its grid cell so the
  stage, not the list, sets the row height.

### The theater layout, shared with the title page's Videos (Dec 3 2026, second pass)

Owner feedback at 2000 to 2560px: an 800px stage, a ~350px details column, then
700 to 900px of nothing, then the queue pinned right; the title page's video
stage sat hard left with the same emptiness. Rebuilt as ONE layout for both:
`components/features/media/theater/` (`TheaterLayout`, `theater-classes.ts`,
`theater-columns.ts`), used by `TrailerTheater` and `VideoGallery`.
- **Nothing beside the stage but the queue.** Stage `minmax(0,1120px)`, queue
  `minmax(20rem,1fr)`, so the queue absorbs every extra pixel. From 1280px the
  caption lies over the stage's lower left on a scrim (`xl:[grid-area:stage]
  xl:self-end`, a second item in the stage's grid area); 1024 to 1279px it sits
  under the stage and the panel spans both rows. One caption element at every
  width, moved by grid placement: the action row inside it is stateful.
- **Rejected:** details as a band under the stage at every width (at 2560 the
  section went past 720px, or the stage shrank to ~960 and the queue grid became
  wider than the stage); a three-column stage | details | grid (the details
  column is text, so it re-creates the band the owner complained about);
  centring the composition (still two 400px+ bands).
- **The panel is a size container** (`@container/queue`). Its shapes are
  `lg:@min-[39rem]/queue:` stacked variants (rows below 39rem, cards above);
  checked in the browser that they win over the plain `lg:` ones. Below 1024px
  the same container exists but every wide class is `lg:`-gated, so a 704px
  tablet strip does not turn into a grid.
- **`auto-fill` fills the width, not the height.** Seven videos in a 1305×630
  panel made 4 columns × 2 rows and a two-card hole. `queueGridColumns` (pure,
  tested) picks the most columns whose rows reach the panel's foot, cards 18 to
  30rem; `TheaterLayout` measures the panel with a ResizeObserver after mount
  and sets `--theater-cols`, read by `grid-cols-[var(--theater-cols,repeat(auto-fill,…))]`.
  So the server HTML and the first client render agree.
- **Colours across the move:** our own text uses theme colours plus `xl:text-white…`.
  Components that take an `onImage` prop (`Availability`, `CastLine`) render
  twice, one hidden per breakpoint: they are stateless, and a `display:none`
  lazy `<img>` is never fetched. `VideoStats` is gone (its theme
  colours could not switch at a breakpoint); the title page's caption carries
  `AudiencePulseBar` (Dec 2026), whose colours switch with `xl:` classes like
  the rest of the caption. Home trailers get no pulse: the home theater has no
  YouTube stats, and it must not start fetching `/api/youtube` per trailer.
- **Thumbnails are sized for the wide cards**: TMDB `w780` (home), YouTube
  `hqdefault` (title pages; its 4:3 letterbox bars are cropped by `object-cover`).
  `mqdefault` is 320px, under a 428px card.
- Measured (dev, 3 Dec 2026), section with heading / stage / panel:
  home 674 / 1120×630 / 1305 wide, 4 columns at 2560; 674 / 1120×630 / 665, 2
  columns at 1920; 598 / 985×554 / rows (320px panel) at 1440; 644 / 601×338 + caption under / rows at 1024; 637 stacked at
  390. Interstellar (19 videos): 678 at 2560 (4 columns) and 1920 (2); 620 at
  1440. Game of Thrones (7): 3 columns at 2560, 2 at 1920, 602 at 1440, 466 at
  1024. Widest horizontal gap inside the section at every width: the 24px
  between stage and panel (the 48px page padding aside).

## Layout traps found building this

- **An unnamed `group-hover` fires when ANY `.group` ancestor is hovered.** The
  Tonight's pick card was a `group`, so hovering anywhere on it zoomed all four
  "Also tonight" tiles at once. Tiles are `group group/tile` and their own
  effects (zoom, title colour, focus ring) use `group-hover/tile:` /
  `group-focus-visible/tile:`. The plain `group` stays only for `ViewerMarks`'
  watched overlay. Never put an unnamed `group` on a container that holds tiles.
  Check it with the CSS `scale` property (Tailwind v4's `scale-*` sets `scale`,
  not `transform`).
- **An `sr-only` span inside a horizontal scroller widens the whole page.** It is
  `position: absolute`; with no positioned ancestor inside the scroll area it is
  not clipped by the scroller's `overflow`, so the tenth card's label sat 2,300px
  to the right and the document grew a horizontal scrollbar. Give the card
  `relative`. `document.documentElement.scrollWidth > innerWidth` catches it.
- **A grid with no explicit column grows to a scroller child's full width on
  phones** (the trailer strip pushed the page to 1,500px). Write
  `grid-cols-[minmax(0,1fr)]` and put `min-w-0` on the item that holds the
  scroller.
- **A link that wraps a whole card cannot contain other links or buttons.** The
  ratings bar and the action row render links, so a card that shows them is an
  `article` with one stretched link, not an `<a>`.
- **Screenshots of a background Browser-pane tab go black after a scroll.** Check
  sizes with `getBoundingClientRect` there, or scroll with the pane's own
  `scroll_to` and expect some frames to fail.

## Local preview against production data

`.claude/launch.json` has `mb-spike-prod-db` (`scripts/spike/dev.cjs --prod-db`):
the dev server takes `DATABASE_URL` from `.env`, which points at the production
database through an SSH tunnel (`ssh -N -L 5433:127.0.0.1:5433 ubuntu@<box>`).
It is a normal read-write connection, the owner's choice on 3 Dec 2026 for this
session; ask before using it again. Background refresh stays off and test auth
is never enabled in that mode. Never run `prisma db push`, seeds or migration
scripts while it is up.

## Watch again (the rewatch row, Dec 3 2026)

Films the signed-in viewer loved and has not seen for a while, one reason each.
The only home section that shows titles the viewer HAS watched; recommendation
rows leave watched titles out.

| What | Where |
|------|-------|
| Selection, ranking, reason wording (pure, `today` is a parameter) | `src/lib/rewatch/select.ts` (+ `.test.ts`) |
| The one read | `src/server/db/postgres/social/rewatch.ts` (`fetchRewatchHistory`) |
| Action (POST, Zod, guest → `[]`) | `src/server/actions/rewatch.ts` (`getRewatchPicks`) |
| Island | `src/components/features/home/rewatch-section.tsx` (+ `.test.tsx`) |

- **Films only.** A series rewatch is a much bigger ask and series "watched" is
  progress-based. Candidate for later: a finished series whose next season opens soon.
- **Qualifies** with affinity ≥ 1.4: score ≥ 8 (4 stars), a heart, Four Favorites, or
  two or more WATCH events. **Ruled out** by score ≤ 6, thumb down, adult, a "Not for
  me" dismissal. NOTE entries are not viewings. A rating with no WATCH event (the
  calibration deck, pre-cascade ratings) still counts as seen.
- **Gap:** 365 days since the last viewing; 120 when a sequel hook applies.
  `last_seen = max(COALESCE(watched_at, created_at))`: a dateless watch (BACKFILL,
  imports, the rating cascade) is bounded by the day it was written. The quick
  "Watched" button stamps `now()` even for a film seen years ago, so a new user's
  catch-up marks do not qualify for a year. Known and accepted: the data cannot tell.
- **Timely hooks**, strongest first: the next film of the same collection opens within
  60 days or opened in the last 14 ("Before Dune: Part Three, out Dec 15"; any
  non-negative film qualifies); a round release anniversary (10, 15, 20… years, ±3
  days); on a subscription / free service in the viewer's country (rank boost and an
  "On Netflix" chip, never the reason line: we do not know WHEN it arrived, so never
  write "now on"). Sequels depend on the upcoming film being in `movies` with its
  `collection_id`; the sequel lookup starts from the viewer's own collections.
- One film per collection, 3 to 10 cards; fewer than 3 → `[]` and nothing renders.
- **Cost:** one query bounded by the viewer's own history (pool capped at 400 before
  the per-title service lookup), no TMDB, no AI, no writes. The island skips the
  request for guests and for stores with fewer than 3 watched films, and calls once
  per page view after mount (`todayString()` and `countryOverride` from the store).
- The release date and the sequel date are TMDB's primary dates, not the viewer's
  region's.

See also: `DESIGN.md` → Home page, `feature-pages.md` (Spotlight section, the
one-liner rules), `server-components.md` (dates under ISR), `performance.md`
(item 15: lazy-load what the home page does not need up front).
