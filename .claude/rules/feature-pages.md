---
paths:
  - "src/lib/features/**"
  - "src/lib/universes/**"
  - "src/app/spotlight/**"
  - "src/app/universe/**"
  - "src/app/year/**"
  - "src/components/features/features/**"
  - "src/components/features/universe/**"
  - "src/components/features/year-review/**"
  - "src/server/services/universes/**"
  - "src/server/services/year-review.ts"
  - "src/server/services/year-metrics.ts"
  - "src/components/features/movie/hero-carousel.tsx"
  - "scripts/snapshot-feature-links.ts"
  - "scripts/lib/feature-routes.json"
---

# Feature pages (universe guides, year in review), shown to visitors as "Spotlight"

Long, designed pages about one universe or one year: `/universe/{slug}` (Dune,
Middle-earth, Avengers: Doomsday) and `/year/{year}` for 2026, 2025 and 2024, each
with seven lens pages and a year switcher. Built on branch `spike/universe-pages`
(Nov to Dec 2026). The design rules (always dark, scoped tokens, per-page typeface,
condensed navbar, the home Spotlight section, what stays mandatory) are in
`DESIGN.md` → Feature pages. This file is the engineering side.

**Naming.** The section is called **Spotlight** everywhere a visitor can read it:
the navbar item, the index at `/spotlight`, the home section, `llms.txt`. It was
"Features" for a day (2 Dec 2026) and was renamed because on a product site that
reads as product features. "Feature page" survives only as the internal name
(`src/lib/features`, `components/features/features`, `FeaturePage`). Do not put the
word "Features" or the path `/features` (now a 404) back into anything user-facing.
The banner on title and person pages says "In the spotlight".

## One registry, and a snapshot that must be regenerated

`src/lib/features/registry.ts` is the single list of feature pages. It is derived:
universes come from `UNIVERSES` (`src/lib/universes/index.ts`), years from `YEARS`
(`year-review/lenses.ts`). Each entry has `href`, `title`, one-line `blurb`, `kind`,
optional `until` (ISO date: the page is "timely" through that day), `updated`,
`hero`, hand-picked `art` and `subpages`.

Everything else reads it:

| Surface | File |
|---------|------|
| `/spotlight` index (static, no TMDB) | `src/app/spotlight/page.tsx` |
| Home Spotlight section (two preview panels) | `src/app/page.tsx` → `features/spotlight-preview.tsx` (`listSpotlight`, `FEATURE_PREVIEWS`) |
| Home hero slide (none today, see below) | `src/app/page.tsx` → `movie/hero-carousel.tsx` (`featureSlides`, `listHeroFeatures`) |
| Spotlight banner on movie / series / person pages (the backlink): above the Overview card on titles, under the hero on people | `features/feature-links.tsx` → `src/lib/features/links.ts` (`getBacklinksFor`, `featureActionLabel`) |
| Navbar + mobile menu active state | `src/lib/features/paths.ts` (`SPOTLIGHT_PATH`, `isSpotlightPath`) |
| Sitemap (`sitemap_static.xml`) | `scripts/generate-sitemap.js` ← `scripts/lib/feature-routes.json` |
| LLM index | `public/llms.txt` (hand-edited; feature pages have NO `.md` twin) |

**Adding a page:** a universe is one line in `UNIVERSES` (plus one optional line in
`UNIVERSE_CARDS` for artwork); a year is one entry in `YEARS` and one in `YEAR_CARDS`.
Then run the snapshot and add the page to `public/llms.txt`:

```
npx tsx scripts/snapshot-feature-links.ts
```

It writes two generated files (commit both):

- `src/lib/features/links.generated.ts`, two things in one file:
  - TMDB id → feature ids, for movies, series and people. Curated entries give
    title ids directly; the Doomsday cast and its earlier titles, the Dune faces and
    each year's ranked titles and people come from the same services the pages use
    (through the same one-day cache).
  - `FEATURE_PREVIEWS`: per feature id, what its home preview panel shows. `images`
    are TMDB file paths (the year's eight hero stills, the Doomsday cast's first
    twelve faces; empty for the drawn Dune and Middle-earth panels) and `figures` are
    two or three FINAL strings with their labels (`"4,963"` / "feature films so far").
    `items` are the page's top films, series and people, at most twelve, best
    first: `type`, TMDB `id`, `name`, `image` (poster or profile path, both 2:3),
    `wide` (a backdrop path, titles only), and two FINAL strings, `lead` and `note`
    (`"$2.5B"` / "box office", "Doctor Doom" / "Robert Downey Jr."). They feed the
    wide cards on the home panel AND the poster tiles on the banner. The panel and
    the banner format nothing and fetch nothing.

  30.6 KB on 2 Dec 2026 (167 movies, 74 series, 226 people, six previews); the
  script refuses to write more than 80 KB, and stops if a page has fewer than
  four items.
- `scripts/lib/feature-routes.json`: the URL list for the sitemap generator, which
  is plain JS and cannot import the registry.

`src/lib/features/registry.test.ts` fails when either file is out of step with the
registry (a feature with no preview, an unknown id, a missing sitemap URL). **The
running year's rankings move daily, so its reverse links and the figures on its
home panel go stale**: rerun the snapshot before a deploy while a year page is still
timely. A stale file means a missing or extra Spotlight banner, or a home figure
a day or more behind the page it links to. It is never an error.

Rules for the registry and its readers:

- **No TMDB, no services, no awaits on a detail-page render.** `FeatureLinks` is a
  synchronous lookup in the generated file. Do not "improve" it by calling the
  universe or year services: those make 100 to 225 TMDB calls cold.
- **The backlink must be seen.** The first version was a small chip strip under
  the cast and the collection, about 1,900px down the Dune page; the owner browsed
  the page and concluded there were no backlinks at all. It is now a banner
  directly above the Overview card on movie and series pages and under the hero on
  person pages. The second version (a card with a thumbnail, title, blurb and
  button) was "can be better too": the banner is now a strip of the Spotlight page
  itself, always dark, in that page's palette and display face, with its backdrop
  behind the copy and a row of the page's top items as poster tiles, the tile of
  the page you are on ringed and labelled "This film" / "This show"
  (`SpotlightItems variant="banner"`, `orderItems`). At most two (`pickBacklinks`: timely first,
  then a universe before a year, then `spotlightRank`, then `id`). The action label
  is derived from the kind and template (`featureActionLabel`), never per title.
  Overview and Top Cast are ONE client component (`media/media-overview.tsx`), so
  "between the overview and the cast" needs a slot prop there; above the Overview
  card needs no change to it.
- **Client components never import the registry.** It pulls in the curated universe
  data. The two navs import `paths.ts` (no imports of its own); the hero carousel
  takes `FeatureCardData` as props and imports the type only.
- Do not link every title of a year to its review (thousands of pages, weak
  signal). Only what the page ranks.
- The hero carousel has two slide kinds (`HeroSlide`: title or feature). A feature
  slide is never slide 0: slide 0 is the LCP image and must stay a title. With no
  `featureSlides` the carousel is unchanged. Pinned by `hero-carousel.test.tsx`.
- **The home page shows NO feature slide today.** The 2026 review had one
  (`hero: true` in `YEAR_CARDS`) until 2 Dec 2026. It was turned off because the
  Spotlight section previews the same page directly under the hero, so the slide
  duplicated the panel beneath it. `listHeroFeatures()` now returns an empty list
  and the carousel renders exactly as it did before feature slides existed. The
  ability is kept: set `hero: true` on a registry entry to bring a slide back, but
  never on a page that is one of the two Spotlight panels. `registry.test.ts` pins
  "no feature slide today"; change that test in the same commit as the flag.

## The home Spotlight section

One full-width section directly under the home hero: at most two panels, each a
miniature of a feature page's own hero (`features/spotlight-preview.tsx`, recipe in
`DESIGN.md`). It replaced a "Features" scroll row on 2 Dec 2026; the owner's rule is
that the home page gets no more scrollers.

- **Which two.** `selectSpotlight` in the registry: timely pages first (nearer
  `until` first), then `spotlightRank`, then the later `updated`, then `id`; it
  takes the best page of each kind before a second of the same kind; the picks are
  shown in `spotlightRank` order. The order is total, so the result never depends on
  registry order. On 2 Dec 2026 that is the 2026 review and Avengers: Doomsday (Dune
  counts down to the same day and loses the tie on rank). Tested.
- **No live data, no awaits.** The home page is ISR and already makes its own TMDB
  and database calls; this section adds none. Images and figures come from
  `FEATURE_PREVIEWS`. Do not call a universe or year service from a panel.
- **A new universe template needs a panel.** `SpotlightPanel` dispatches on the
  template and its last branch is typed as the lore page, so a fourth template is
  a type error there until it gets its own panel.
- **Fonts: `preload: false`** (`spotlight-fonts.ts`). `next/font` preloads a font on
  every route whose module graph declares it, rendered or not. All four panels are
  imported by the home page but two render, so without this the home page would
  preload three display families. With it the browser fetches a font file only
  when text uses it. Today both panels use Big Shoulders: one extra font file
  (expected, not measured in a browser).
- **The art CSS is copied, not imported.** The pages' hero rules size from the
  viewport (`vw`, `svh`) and carry load and scroll-driven animations; a panel must
  fit its own width and must not move with the home page's scroll. Importing the
  four page modules would also add about 59 KB of CSS to the home page. `DuneSky`
  and `Countdown` ARE imported (so `guide.module.css`, 15 KB, is on the home page);
  the panel switches the sky's scroll animations off with
  `.duneScene svg * { animation: none }`.
- **One capped art height for every panel; the word's width follows from it.**
  Three sizings were tried on 2 Dec 2026, and the owner rejected the first two in
  a browser:
  1. a guessed `font-size` in `cqw`: the numerals sat in the left half of a tall,
     mostly empty box;
  2. every word stretched to the panel's full width: "2026" came out about 300px
     tall and swallowed its panel, "DOOMSDAY" about 110px, so the pair did not
     match and the shorter panel had an empty band in the middle;
  3. (kept) ONE art height, `clamp(6rem, 8cqw + 2.75rem, 9rem)`, for every panel.
     The art is as wide as its own shape at that height, left-aligned, and is
     scaled down to the panel's width only when it would overflow. The info row
     follows the art directly and spare room in the shorter panel falls at the
     bottom.

  Do not make a word "fill the width" again: words of different lengths then get
  different heights. What makes sizing by height possible is knowing the word's
  shape, which CSS cannot measure (`spotlight-type.ts`): a table of measured
  advance widths per display face, and the word drawn as SVG `<text>` with one
  explicit `x` per glyph in a viewBox exactly as wide as the word. The art box is
  `width: min(100%, art height x ratio)` with `aspect-ratio: ratio` (`--ratio` is
  set inline per panel), the SVGs fill it, and the outline twin (same viewBox,
  same positions) cannot drift from the plate. (`textLength` was considered and
  not used: explicit positions leave nothing to each browser's own adjustment
  rules.)
  - The advance widths were read from the woff2 files next/font downloads
    (`.next/dev/static/media`) with Python fontTools (`pip install brotli` for
    woff2; `instantiateVariableFont(font, {"wght": 900})` for the weight in use,
    because a variable font's `hmtx` holds the DEFAULT weight's widths, 100 for
    Big Shoulders). The fontkit bundled in Next cannot instantiate a variation
    from a woff2. A new display face, or a glyph outside the tables (they hold
    digits and capitals), needs the same measurement; an unknown glyph falls back
    to the face's average and the word is then slightly off.
  - Kerning is not applied (explicit positions). It was at most 1.6% of the width
    of the words in use.
- **The body answers to the panel, not the viewport** (`@container
  (min-width: 36rem)` in the CSS module): the action sits beside the headline only
  when the panel itself is wide enough. Two panels at a 1024px viewport are each
  about 470px wide and put it last, under the cards.
- **What fills a panel: wide cards, not posters, not big figures** (2 Dec 2026,
  three rounds with the owner).
  1. Art, then three large stacked figures: the right two thirds of each panel
     was empty.
  2. A row of twelve small poster tiles with two-line captions: "instead of many
     posters how about some wide cards". It read as one more scroller and made
     the panel 446px tall.
  3. (kept) One line of figures and ONE row of 16:9 wide cards: a title is its
     backdrop with the figure and name on a scrim, a person is their 2:3 portrait
     with two lines beside it. Three per panel on a desktop, two on a phone,
     panel about 358px tall.
- **A row that always fills the width, with no breakpoints** (`.items` in the CSS
  module, used by the cards and by the banner's tiles): `grid-template-columns:
  repeat(auto-fit, minmax(MIN, 1fr))`, `grid-template-rows: auto`,
  `grid-auto-rows: 0`, `overflow: hidden`. The grid fits as many columns as there
  is room for and stretches them to the edge; items that do not fit wrap into
  rows of zero height and are clipped. Every item stays in the HTML. MIN may use
  `cqw` (`clamp(8.75rem, 28cqw, 13rem)`), so the count follows the panel. For
  fixed-size items against one edge use `auto-fill` with a definite max
  (`minmax(3.5rem, 4.25rem)`) and `justify-content: end` (the banner from 40rem).
  - A class that sets `grid-area: <name>` for one parent grid breaks in another
    grid that has no such area: the item lands in an implicit column and the row
    collapses to one tile (the banner showed 1 of 12 until `.bannerItems` reset
    `grid-area: auto`).
  - Tailwind's `block` on the same element cancels `line-clamp-*` (it needs
    `display: -webkit-box`). The banner's blurb ran to three lines until `block`
    came off.
- **The line of figures must not repeat the cards.** The year panel's figures were
  top gross and best score, which the first two cards now say; they are the
  year's size instead (feature films, series, countries).
- **Container units resolve against an ANCESTOR container.** A length in `cqw` on
  the panel itself (the container) would measure whatever contains the panel, so
  such rules sit on the panel's children.
- **No fixed panel height.** The content sets the height and the grid stretches
  the two panels to match. The body is a grid whose cards row takes the spare
  height and sits on its floor (`grid-template-rows: auto auto 1fr`,
  `align-self: end` on the row), so two panels end on the same line when one
  panel's figures wrap. A fixed height with `overflow: clip` would cut the action
  off whenever copy wraps.
- **The home page no longer imports a guide page's stylesheet.** The panels used
  the pages' `Countdown` (which imports `guide.module.css`); they now use
  `InlineCountdown` (`spotlight-countdown.tsx`), a few lines with the same
  server-renders-the-date rule.

## The build-time prerender trap (read before touching `generateStaticParams`)

`next build` runs in CI. `TMDB_API_KEY` there is the real secret only if that
secret exists, otherwise a placeholder (`deploy-ec2.yml`). A feature route that
returns real params from `generateStaticParams` is prerendered AT BUILD TIME. With
no working key the services swallow every failure (they never throw: a failed call
becomes a curated-only entry or an empty list), the page renders "successfully"
with no data, and ISR serves that blank page for the whole `revalidate` window (a
day). With a working key the build instead makes every page's cold TMDB calls on
the runner (about 115 for Doomsday, about 225 for the year hub).

The safe pattern, used by `src/app/universe/[slug]/page.tsx` and both year routes:

1. `generateStaticParams()` returns `[]`: nothing is prerendered, every page is
   rendered on demand on the box with the real key, and ISR still applies (a
   dynamic route with NO `generateStaticParams` is rendered per request, see
   `performance.md` item 1).
2. No `dynamicParams = false` (with an empty list it would 404 every slug).
   Unknown slugs get `notFound()` from `generateMetadata`, which resolves before
   any byte is sent (`htmlLimitedBots: /.*/`), so the status is a real 404. Do not
   add a `loading.tsx` to these routes: it would lock the status to 200.
3. **Throw when the essential data is missing** (`assertUniverseData` in
   `src/lib/features/universe-data-guard.ts`, tested): no cast for
   a prep page, or more than one curated title with no TMDB data for a guide or
   lore page. A thrown render is a 500, which Next does not write to the ISR
   cache and which carries no `Cache-Control` for Cloudflare to cache. A first
   render is retried by the next request; a failed revalidation keeps serving the
   previous good copy. A blank 200 would be cached for a day at the origin and at
   the edge. (As of 2 Dec 2026 the 404 path is checked on the dev server; the 500
   path has NOT been exercised on a production build. Check it once after the
   first deploy: block TMDB on a throwaway `next start` and confirm a 500, then a
   200 on the next request.)

`/year/[year]` and `/year/[year]/[lens]` follow the same three steps since
2 Dec 2026: `generateStaticParams` returns `[]`, `parseYear` and `getLens` turn bad
params into `notFound()`, and each page throws instead of rendering with no TMDB
data (the lens page when every list of its view is empty).

## CSS and rendering lessons from this branch

- **`overflow: clip`, not `overflow: hidden`, around scroll-driven animation.**
  `overflow: hidden` makes the element a scroll container, so a descendant's
  `animation-timeline: view()` (or `position: sticky`) resolves against that box
  instead of the page and the animation never advances. `clip` cuts the overflow
  without creating a scroll container (`guide.module.css`: `.hero`, `.stagePin`).
- **Background tabs pause CSS animations and `requestAnimationFrame`, so a
  screenshot of a hidden tab lies.** It shows the first frame, or an element still
  at its entrance `opacity: 0`, and reads as a rendering bug. Front the tab before
  judging motion, or check `document.getAnimations()`. The canvas stages stop
  themselves on `visibilitychange` on purpose (`sand-stage.tsx`).
- **TMDB artwork must be an `<img>` (or `next/image`), never a CSS
  `background-image`.** `image.tmdb.org` is blocked on some networks. The inline
  fallback script (`src/lib/tmdb-img/fallback-script.ts`) catches the `error` event
  of an `<img>` and retries it through `/tmdb-img`; a CSS background fires no event
  and stays blank. The year marquee is a wall of real `<img>` posters under a
  blend-mode plate for this reason (`year.module.css`). Do not add `srcset` with
  TMDB URLs either: the script rewrites `src` only.
- **TMDB's discover `total_results` stops at 20,000.** A year has more films than
  that, so a single discover call under-reports the total. Sum narrower queries
  instead (the year total is the sum of the twelve monthly totals,
  `year-review.ts` `getCalendar`).
- **A new file under `public/` needs a Next restart in production.** Next lists
  `public/` once at boot, so a file created later 404s until the process restarts
  (the sitemap chunks did exactly this, see `seo-search-console.md`). Files that
  arrive WITH a deploy are fine, because the deploy restarts Next. That covers
  `public/data/world-ind.json` (the globe's map) and
  `public/fonts/alcarin-tengwar/`. Feature URLs go in the existing
  `sitemap_static.xml` for the same reason: no new sitemap file name.
- `.gitignore` ignores every `data` directory. `public/data/world-ind.json` is
  re-included by a three-line negation; anything else added under `public/data/`
  is still ignored and will be missing in production without its own line.
- The world map must contain every country code the year review lists
  (`world-ind.test.ts`).

## Year in review: what a number counts (audited 2 Dec 2026)

The first version printed raw discover totals as "films released": 48,442 for
2026, and Brazil (2,131) above India (1,706). Two thirds of those entries were
shorts, student films and stubs. The definitions now live in ONE file,
`year-review/definitions.ts` (with the measurements), and the services apply
them through `discoverFilms` / `discoverSeries` in `year-metrics.ts`. Rules:

- **A film** is a released feature: runtime 60 minutes or more, at least one TMDB
  vote, not the TV Movie genre, not keyworded stand-up or concert film, not dated
  after today. **A series** is TMDB type Scripted or Miniseries, first aired, at
  least one vote. Every worldwide count AND every sample pool goes through the
  two helpers. Bare `discover` is only for the "still to come" list.
- **`with_release_type` is ignored by discover unless `region` is set** (the same
  total came back for theatrical, digital and TV). It cannot filter a worldwide
  count, so "theatrical" is not part of the worldwide definition, and the page
  says so.
- **A country's count is its own definition: its own cinema releases**
  (`discoverHomeReleases`, field `filmCount` on `hub.countries.countries[]`): a
  feature film (same runtime, genre and keyword rules, NO vote floor) whose
  primary release date is in the year, that lists the country as an origin and
  has a theatrical release (types 2|3) dated in the year in that same country.
  One discover call per country gives the count and the five most voted of the
  counted films. 2024: US 1,172, IN 824, FR 408, JP 371, CN 326, BR 233. The
  list is ranked by it and the globe is coloured by it on a log scale
  (`countLevel`, legend "Fewer / More"). History, so nobody repeats it:
  1. the raw count ranked Brazil over India (shorts and stubs);
  2. a count with a vote floor follows TMDB's user base (India 550);
  3. the counts were then removed altogether, because no filter makes countries
     comparable with national tallies. The owner's answer was "I don't see counts
     on countries": they wanted the right count, not no count;
  4. the home-release count is the only one where India outranks Brazil, as real
     output does. It is still not a national tally: for 2024 it is 45% of India's
     cinema releases (FICCI-EY 1,823), 54% of Japan's (Eiren 685), 3% of
     Nigeria's classified films, and 132% of France's CNC approvals and 206% of
     US and Canada releases. So the caveat sentence (`COUNTRY_LIMIT_SENTENCE`)
     says "TMDB's records, not national tallies", low for some and high for
     others. Do not shorten it to "lower than national tallies": that is false
     for France, Brazil and the United States.
- **The primary-year condition is what keeps re-releases out of a `region`
  query.** `release_date` with a `region` matches ANY release entry in that
  country, so without `primary_release_year` Fight Club was the most voted
  "2026 film from the United States" and counts ran about 10% high. The cost: a
  film that premiered at a festival one year and opened at home the next is in
  neither year.
- **A vote floor makes the newest months of a running year read low**, so the
  running year names no busiest month and the calendar says the months will rise.
- **Wording.** Sorted by TMDB votes is "most voted"; by TMDB popularity is "most
  popular on TMDB"; a score list states its vote floor (`VOTE_FLOORS`). Never
  "most watched", "best reviewed" or a bare "films released".
- **Box office is TMDB's revenue field, which tracks Box Office Mojo** (89 of the
  90 records checked across three years agreed within 10%). A record that Box
  Office Mojo contradicts tenfold goes in `DISPUTED_GROSS` with both figures and
  is left out; the page counts how many were.
- The three home-panel figures come from the snapshot script; rerun it after
  changing a definition.

## Dev-only switch: `DEV_DISABLE_SCRAPER_SHED`

`scraperShedReason` in `src/proxy.ts` returns early when
`NODE_ENV !== "production"` AND `DEV_DISABLE_SCRAPER_SHED === "true"`, so the
Claude desktop browser pane (whose UA is shed as a bot) and plain `curl` can load
pages locally. It cannot take effect in production: `next build` inlines
`process.env.NODE_ENV` as `"production"`, so the branch is compiled out of the
production bundle whatever the box's environment says, and `next start` and the
PM2 config set `NODE_ENV=production` as well. The only place that sets the
variable is `scripts/spike/dev.cjs`. Keep the `NODE_ENV` half of the condition;
never turn it into a single env check.

## Checking these pages locally

- The dev launcher is `scripts/spike/dev.cjs` (port 3009, local DB URL forced,
  shed off). Without the local Postgres the home page renders with no hero and no
  trending rows (`getTrending` fails closed), so the hero slide cannot be seen
  there (and no page asks for one today); the Spotlight section and the feature
  pages themselves only need the snapshot and TMDB. `curl` shows the section's HTML
  (`data-testid="home-spotlight"`, `data-spotlight-panel="<feature id>"`).
- Right after an edit, a dev request can come back as a 500 or as "Switched to
  client rendering" with `useSession must be wrapped in a <SessionProvider />` or
  "module factory is not available". That is Turbopack serving a half-rebuilt
  module graph. Request the page again before debugging (same family as the HMR
  hydration note in `performance.md`).

See also: `DESIGN.md` → Feature pages, `performance.md` (items 1, 15, 15b, 18),
`server-components.md`, `seo-search-console.md` (sitemaps), `llm-friendly.md`,
`pwa-mobile.md` (the TMDB image fallback and the service worker).
