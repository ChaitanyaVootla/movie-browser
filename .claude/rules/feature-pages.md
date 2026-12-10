---
paths:
  - "src/lib/features/**"
  - "src/lib/universes/**"
  - "src/lib/interstellar/**"
  - "src/app/spotlight/**"
  - "src/app/universe/**"
  - "src/app/year/**"
  - "src/app/country/**"
  - "src/app/language/**"
  - "src/components/features/features/**"
  - "src/components/features/universe/**"
  - "src/components/features/year-review/**"
  - "src/components/features/scope-year/**"
  - "src/components/features/spotlight/**"
  - "src/server/services/universes/**"
  - "src/server/services/year-review.ts"
  - "src/server/services/year-metrics.ts"
  - "src/server/services/scope-year.ts"
  - "src/server/services/title-hooks.ts"
  - "src/components/features/movie/hero-carousel.tsx"
  - "scripts/snapshot-feature-links.ts"
  - "scripts/compose-spotlight-art.ts"
  - "scripts/lib/spotlight-art-compose.ts"
  - "scripts/lib/feature-routes.json"
---

# Feature pages (universe guides, year in review), shown to visitors as "Spotlight"

Long, designed pages about one universe or one year: `/universe/{slug}` (Dune,
Middle-earth, Avengers: Doomsday) and `/year/{year}` for 2026, 2025 and 2024, each
with seven lens pages and a year switcher. Built on branch `spike/universe-pages`
(Nov to Dec 2026). Since 3 Dec 2026 (branch `feat/country-language-pages`) also
`/country/{slug}/{year}` and `/language/{slug}/{year}`: one country's or one
language's films in one year, for any year from 1970 (its own section below).
The design rules (always dark, scoped tokens, per-page typeface, condensed navbar, the home Spotlight section, what stays mandatory) are in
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
| `/spotlight` index (static: registry and snapshot only, no TMDB, no database): every page as a home-style panel (`SpotlightPanel`), lens chips under each year panel, the two scope directories | `src/app/spotlight/page.tsx` |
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

It writes three generated files (commit all three; the third,
`src/lib/features/scope-counts.generated.ts`, is described under "A country or a
language in a year" below):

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
- **No AI one-liners in the panels, on `/spotlight` or in the banner** (the owner,
  3 Dec 2026: one-liners belong "in the actual pages only", on their large title
  cards). A day of captions under the panels' wide cards was built and reverted.
- **`/spotlight` uses the same panels** (since 3 Dec 2026; it had plain
  `FeatureCard`s, now deleted, and the owner asked why the index was not using the
  rich containers). Groups "Right now" and "Any time" from `groupFeatures()`, one
  column on phones, two from `md`, and with an odd count the last panel spans both
  columns (a full-width panel shows more cards). The panel is one `<a>`, so a year
  page's lens links cannot go inside it: they are chips in a wrapper under the
  panel (`data-lens-chip`). The page is synchronous and reads the registry and the
  snapshot only, so its build-time prerender is already complete
  (`src/app/spotlight/page.test.tsx` renders it with nothing but the fonts mocked).
- **A new universe template needs a panel.** `SpotlightPanel` dispatches on the
  template and its last branch is typed as the lore page, so a fourth template is
  a type error there until it gets its own panel.
- **Fonts: `preload: false`** (`spotlight-fonts.ts`). `next/font` preloads a font on
  every route whose module graph declares it, rendered or not. All four panels are
  imported by the home page but two render, so without this the home page would
  preload three display families. With it the browser fetches a font file only
  when text uses it. Today both panels use Big Shoulders: one extra font file
  (expected, not measured in a browser).
- **The knockout walls are pre-composed images, not walls of TMDB `<img>`s**
  (3 Dec 2026). Measured on the dev home page at 1440x900: the two walls were 20
  lazy TMDB requests (8 `w300` stills, 126 KB; 12 `w185` faces, 138 KB), the
  panels sit at y=564 so "lazy" deferred nothing on a desktop, and where
  image.tmdb.org is blocked each tile failed once and retried through `/tmdb-img`
  (40 requests, all origin-bound for the retries). Now each wall is ONE same-origin
  WebP at 1x/2x: 26 KB for both panels at 1x, 74 KB at 2x, 2 requests, 8 fewer DOM
  nodes per art. How:
  - `features/spotlight-art.ts` is the one description of a wall (the knockout's
    word and plate, `knockoutFor(feature)`, the tile layout, the CSS filter
    functions written out exactly in 8-bit sRGB, the prep wash, the key and the
    path). The panel, the composer and the tests all read it.
  - `scripts/lib/spotlight-art-compose.ts` downloads larger sources (`w780` stills,
    `h632` faces, so every tile is a downscale), composes with sharp (already in
    node_modules as Next's optional dependency, 0.34.5; not in package.json), and
    writes `public/images/spotlight/<slug>.<key>@{1,2}x.webp` plus
    `src/lib/features/spotlight-art.generated.ts`. It deletes the files of older
    keys. The snapshot script runs it before writing anything else; alone it is
    `npx tsx scripts/compose-spotlight-art.ts` (image downloads only: no TMDB key,
    no database, no app cache), for when only the composition changed.
  - The key is a hash of the wall's images, word and `ART_VERSION`, so the file
    name changes with the content (safe under the `/images/:path*` cache rule: a
    day in the browser, a week at the edge). `spotlight-art.test.ts` fails when the
    committed walls are not in step with `FEATURE_PREVIEWS` or a file is missing.
    Bump `ART_VERSION` when the filters or the layout change.
  - Commit the `.webp` files with the generated module: a file under `public/`
    exists in production only after the deploy that ships it.
  - Keep the plate and the outline as live SVG text over the image: baking the
    word in too would blur it at non-integer scales and drop the outline twin.
- **A panel renders at most six cards** (`PANEL_MAX_CARDS`). The row clips what
  does not fit, but a clipped `loading="lazy"` image still downloads: all 24 card
  images of the two home panels loaded, 18 of them hidden (265 KB). Six is the most
  a full-width panel shows. The banner keeps all twelve tiles.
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

## A country or a language in a year (`/country/*`, `/language/*`)

`/country/india/2026`, `/language/telugu/2019`: 47 countries x 30 languages x
every year from 1970, about 4,400 possible URLs. ONE template for both scopes.
A `Scope` (`{ type, code, name, slug, adjective }`) picks the TMDB query; nothing
else forks.

| What | Where |
|------|-------|
| Slug tables, years, paths, the page / index / sitemap rules and the three link rules (plain data, tested) | `src/lib/features/scopes.ts` (+ `scopes.test.ts`) |
| Which months to ask TMDB about (pure, tested) | `src/lib/features/scope-months.ts` (+ test) |
| Title, description, canonical, robots (pure, tested) | `src/lib/features/scope-meta.ts` |
| The data: at most 26 TMDB calls | `src/server/services/scope-year.ts` |
| The page, and what the two routes share | `components/features/scope-year/{scope-year-page,scope-route}.tsx` |
| Routes (each only names its scope type and exports the ISR settings) | `src/app/{country,language}/[slug]/[year]/page.tsx`, and `[slug]/page.tsx` for the redirect |
| Counted films per scope for the review years (GENERATED) | `src/lib/features/scope-counts.generated.ts` |

**The two counts** (definitions.ts is still the one place for definitions):
- a country: its own cinema releases, `homeReleaseQuery`, the same query the
  countries lens sends, so India 2026 reads 734 on both pages and the lens's
  cached answer is reused;
- a language: `filmQuery` (the one definition of a film, at least one vote)
  plus `with_original_language`. No release-type filter: there is no one
  "home" region for a language.
The two do not add up, and the page says so: India x Telugu is 134 (no vote
floor) while Telugu worldwide is 79 (vote floor).

**Twenty-six calls a page at most, and the number is the design.** Crawlers
walk long tails and these are thousands of URLs, so `MAX_CALLS` is a budget,
not a guess: 4 fixed (most voted, by gross, by score, series), 12 at most for
the months, 2 at most for the neighbouring years, and 8 shared by the cross
cut (at most 5, one exact count per language or per country) and the grosses
of the top films by gross (3 to 5; discover returns no revenue, and
`revenue.desc` happily lists films with none). Measured on 3 Dec 2026: India
2026 makes 25, Telugu 2026 makes 23, a finished year with five cross rows 26.
Do not add a call without taking one away. `getScopeLead` is the first call
alone: the metadata, the 404 decision, the redirect and the year switcher use
it, so a scope with no page costs ONE call.

**The months are exact, and that was the first thing the owner sent back.** The
first version (12 calls a page) placed the 29 films of the ranked lists by
month: "Jan, 4 of 29". A sample of 29 of 734 says nothing about when Indian
films open. Now one call per month that has begun gives the month's
`total_results` and its most voted film (`scope-months.ts`: a month that has
not begun makes no call, tested). A film is placed by its PRIMARY release
date for both scopes, so every counted film is in exactly one month and the
months add up to the count (India 2026: 734 and 734). Placing a country's
films by their home release date would count a film twice when TMDB lists a
limited and then a wide release. The genre mix has no exact answer short of a
call per genre, so it is counted over every film those calls and the ranked
lists returned: 220 of India's 734, and ALL of Telugu's 79, in which case the
page says "all" (`sample.whole`), not "a sample".

**Which URL is a page** (all decided in `generateMetadata`, no `loading.tsx`,
so the statuses are real):
- unknown slug, or a year outside 1970 to the calendar year: 404, no TMDB call;
- fewer than `SCOPE_MIN_FILMS` (5) counted films: 404 (cached for a day like
  any ISR answer, so a crawler costs one call a day per thin URL);
- 5 to 19 films: the page renders with `robots: noindex, follow`
  (`SCOPE_INDEX_MIN_FILMS`, 20). Thin pages are what cost this site Google's
  trust (`seo-search-console.md`);
- **TMDB did not answer: THROW, never 404.** `discover` turns a failure into
  an empty list, which here would be a cached 404 for a page that exists.
  `discoverOrNull` returns null on failure and the route throws (a 500 is not
  cached).
- `/country/{slug}` and `/language/{slug}` redirect to the latest year that
  has a page: the calendar year, or the year before while the new one is
  under five films (every January). **307, not 308**: the brief asked for a
  308, but the target moves, browsers cache a 308 for good, and a 308 tells
  search engines the bare URL is gone.

**Sitemap and links.** Only `SCOPE_SITEMAP_YEARS` (the review years) x scopes
at or above the index floor go in the sitemap: 203 URLs on 2 Dec 2026. The
snapshot script works it out (one call per scope per year, 231, of which 141
are the countries lens's own cached calls), writes
`scope-counts.generated.ts` and appends the URLs to `feature-routes.json`;
`registry.test.ts` fails if the two disagree. Widen the sitemap by changing
that one constant and rerunning the script. Everything that links to these
pages without calling TMDB reads the generated counts and only offers scopes
that have a page: the two directories on `/spotlight` and the languages chart
on the genres lens. The countries lens links from its live `filmCount`.

**No link on a country or language page may lead to a 404** (three rules in
`scopes.ts`, tested; the first version left two of them unchecked and offered
every scope for unchecked years behind `rel="nofollow"`):
- the year switcher shows a year only when `yearHasPage` of that year's count
  (the neighbouring page's own first call, so it is cached for the reader who
  follows it). A direct neighbour with no page is left out; nothing hunts
  further, so a scope can have a gap the switcher does not cross;
- a cross-cut row links only from `SCOPE_CROSS_LINK_MIN_FILMS` (20) films on
  this page, and for a snapshot year only when the target is known to have a
  page (`crossRowHasLink`). Outside the snapshot years this is a margin, not
  a proof: the other page counts its films its own way;
- "another country / language" (`jumpScopes`): for a snapshot year, every
  scope with a page; for any other year, a fixed list of 14 countries and 11
  languages that had at least 14 counted films in every year sampled (1970,
  1980, 1995 for all, six more years for the weaker ones). Brazil and
  Argentina are NOT on it (11 and 9 films in 1992, when their industries had
  nearly stopped), nor China and Russia (3 and 0 in 1970: Soviet films are
  not `RU`), nor Tamil, Telugu and Cantonese.

**Wording traps.**
- A language whose name is also a country's adjective says "-language"
  (`scopeFilmsPhrase`): "French films of 2026" is `/country/france`,
  "French-language films of 2026" is `/language/french`. Without it 16 pairs
  of pages had the same title. "Telugu films" stays as it is.
- TMDB's language codes are its own: `zh` is Mandarin, `cn` is Cantonese.
- The score list's vote floor is relative (`scopeScoreFloor`): a tenth of the
  votes of the scope's most voted film, never under 50. The year review's
  1,000 would empty most of these pages (India's most voted film of 2026 has
  183 votes) and a fixed 50 would let a few dozen fans top the American list.
- A country's gross list drops entries with no votes: the home-release query
  has no vote floor, and a big gross on an unrated entry is the junk the box
  office audit found.

**Formatting trap on this machine.** The working tree is CRLF
(`core.autocrlf=true`) and `.prettierrc` writes LF, so `prettier --write` on a
folder rewrites every file in it and `git status` lists them all as modified.
Run prettier on the files you edited, with `--end-of-line auto`.

## The shared kit (`components/features/spotlight/`) and the AI one-liners

The year review, its lens pages and the country and language pages share one kit
(recipes in `DESIGN.md` -> Feature pages -> Shared pieces): `InfoNote`, `Intro`
(heading + optional one-line `lead` + the note as `children`), `FigureLine`,
`LeadTitle`, `Bar`, styled by `kit.module.css`. Built on top of it in
`year-review/`: `RankedTitles` (lead card + grid numbered from 2, `lens-parts.tsx`)
and `YearNumerals` (the knockout year, used by the hub and the scope pages). The
owner's rule: an explanation of how something is counted goes in the note, never as
a paragraph between lists (3 Dec 2026).

Gotchas, each found the hard way:

- **Never set `display` on a `[popover]` class.** The browser hides a closed popover
  with `display: none` from its own stylesheet; any author `display` beats it and
  shows every note on the page at once. Animate with `overlay`/`display`
  `allow-discrete` transitions instead (`.note` does).
- **A CSS-module class is unlayered and beats Tailwind utilities on the same
  element.** Tailwind v4 puts utilities in `@layer utilities`, and unlayered rules
  win regardless of specificity. A `className="hidden"` next to a module class that
  sets `display` does nothing. Put the variation in the module, or on a wrapper.
- **Note content must be phrasing content.** The button and the note are `span`s so
  a note can sit inside a `<p>` (the hub's totals sentence, a `FigureLine`). A `div`
  or `p` inside it is re-parented by the HTML parser and breaks hydration. Pass text,
  `strong`, `a`, `span`.
- React writes the button's attribute as `popoverTarget`; the HTML parser lowercases
  it. Grep served HTML case-insensitively (`kit.test.tsx` does).
- **AI one-liners are read-only.** `getTitleHooks` (`src/server/services/title-hooks.ts`)
  reads `ai_data.hook` for at most `MAX_HOOK_TITLES` (60) titles in at most two
  queries (one per media type), selecting the id and the hook alone. It never
  generates anything: a title without a hook gets one the usual way, when someone
  opens its detail page. It fails open to `NO_HOOKS` (logged), so the pages render
  with the database down. ONE call per page render, after the empty-data guards:
  `app/year/[year]/page.tsx`, `lens-page.tsx` (best, box office, calendar only),
  `scope-route.tsx` and the lore universe page (`lore-page.tsx`, in its
  `Promise.all`). Which titles a view asks about is pure and tested
  (`year-review/lens-hooks.ts`: each list's lead, the first `GROSS_HOOK_ROWS` (3) box
  office rows, each month's top film; `src/lib/features/universe-hooks.ts`: the lore
  grid, at most 20). It adds no TMDB call: the loaders are request-cached and the
  selectors read the same data the page renders.
- **Where one-liners go: large title cards on the actual pages, and only where no
  hand-written sentence is already shown** (owner, 3 Dec 2026). Today: `LeadTitle`
  at the top of every ranked list (best, most voted, and since 3 Dec the box office:
  the #1 grossing film is a lead card captioned "$2.5B worldwide gross, $200M budget,
  3.1× return", or gross and date on a country / language page, and `GrossList`
  then starts at rank 2 via `start`, its bars still a share of #1; the hub's
  `HUB_ROWS` cut counts list rows after the lead), box office ranks 2 and 3, the
  calendar's month frames, and the Middle-earth "On screen, in story order" poster
  grid. Left alone on purpose: the Dune watch order (every row shows its curated
  `note`), the Doomsday page (its title cards are 48px rows in the builder; the
  large tiles are people), and the lore journey scenes (people and curated copy).
  Never in the home or `/spotlight` panels or the banner. A client component gets
  the hook as a plain string prop on its item, never the whole map.
- A hook longer than `HOOK_MAX_CHARS` (220) or empty is dropped (`cleanHook`), and the
  lead card is laid out to read complete without one.

## The viewer's own state (watched, rated, in progress)

Added 3 Dec 2026 after the owner asked whether these pages know what the viewer
has watched. Recipe in `DESIGN.md` → Feature pages → Shared pieces.

- **Client-side only, after the store hydrates.** `useViewerLibrary()`
  (`components/features/spotlight/viewer-state.tsx`) returns null until
  `isHydrated`, so the ISR HTML and the first client render are the same
  viewer-agnostic markup. Nothing on a render path reads the session; nothing new
  is fetched (the store is hydrated by the app shell from `/api/user/library`).
- **Matched by site path.** Every list already carries each title's `href`;
  `mediaRefFromHref` (`src/lib/features/seen.ts`, pure, tested) reads
  `/movie/{id}` and `/series/{id}` from it, so no list ships an extra id. A new
  list only has to pass its hrefs.
- **"Seen" is the cards' definition**: a film in `watchedMovies`; a series whose
  progress reaches its episode count ("started" below that, or with an unknown
  count). Diary `NOTE` rows never count (the library route already filters them).
- What reads it: `PosterTile` and `LeadTitle` (so every ranked list, poster grid,
  calendar list and scope page), `GrossList` rows, the calendar month frames,
  `RankedTitles` (`SeenCount`), the Dune watch order (tags + count) and marathon
  (Keep / Skip), the Middle-earth story-order grid, and the Doomsday builder
  (what is left, hide-seen switch, "N seen" on each cast tile).
- **The Doomsday builder has no checklist of its own.** It picks CHARACTERS, not
  titles; "seen" comes only from the account. Ticking a title on the page would
  have to write to the diary (it is the shared `TitleActions` job, from a title's
  preview or detail page), so the planner reads and never writes.
- Not covered, on purpose: the home and `/spotlight` panels and the Spotlight
  banner (another owner's files; see the report of 3 Dec 2026 for the plan), the
  people grids (people are not watched) and the year hub's poster marquee
  (decorative).
- **The Doomsday timeline stops** (since 3 Dec 2026): `prep-seen.ts` (pure,
  tested) turns the library into a title-key map (`stopStates`), computed once in
  the builder and passed to `HeroLanes` as a plain prop. Seen = grey stop, started
  series = `--sig` progress arc, key entries only when present, "N titles, M seen"
  on each character's label. `prep-builder.test.tsx` pins "nothing in the server
  HTML" and "marks after hydration" by setting `useUserStore` directly (the way to
  check it while signed out).

## The Doomsday timeline: one screen (3 Dec 2026)

The owner: "the tree in Doomsday needs scrolling on a normal full screen". It was
a 1400 x 1973 viewBox (58 lanes at 25 units plus gaps and slanted title names),
1264px tall at 1440x900. Now 940 x 795 (45 rows at 17 units), fully visible under
the navbar at 1440x900, 1920x1080 and 2174x1263 (measured: chart bottom 885 of
900, 1068 of 1080, 1251 of 1263).
- **Packing** (`packRuns` in `prep-lanes-layout.ts`, tested): the arriving actor's
  run owns row 0 and the gutter; every other run goes in the first row where its
  span plus its actor's name (before the run, else after it) overlaps nothing,
  else a new row named in the gutter. Mister Fantastic's four actors are one row.
  `LABEL_CHAR` (6.6 units at 11.5px) is an estimate of Montserrat's advance; if
  names ever collide, raise it, do not shrink the font.
- **The stage** (`prep.module.css` `.stage`, from 80rem): `container-type: size`,
  `height: calc(100svh - 4rem)`; its child grid's first column is
  `clamp(36rem, (100cqh - var(--head) - 1.5rem) * var(--ratio), 100cqw - 27rem)`.
  The cq units sit on the CHILD (a container cannot query itself). `--head` (8.4rem)
  is the fixed header (title row, pills, key); if the header grows, raise it or the
  chart letterboxes (`preserveAspectRatio="xMinYMin meet"`, so it never overflows).
- **Under xl** the chart scrolls sideways (`min-width: 58rem`) and a second, narrow
  SVG of the character names is `position: sticky; left: 0` over it. It shows only
  when the scroller is narrower than the chart (`@container (max-width: 57.99rem)`,
  itself inside `@media (max-width: 79.99rem)`: from xl the chart column can be
  under 58rem and must not hide its own names). The chart's own role labels are
  hidden while the pinned column shows, or they peek through its fade.
- **Interaction**: stops are SVG `<a>` with `tabIndex=-1`; keyboard reaches them
  from the character toggle with the arrow keys (`HeroLanes`, tested). A tap pins
  the card (first tap `preventDefault`s the link); a mouse click follows it.
  `CSS.escape` is not in jsdom: find a stop by comparing `data-stop` values.

## Middle-earth: light, lettering, legibility (3 Dec 2026)

Recipe in `DESIGN.md` → Feature pages → "Middle-earth: the title card and its
light". Engineering notes:
- `Cinzel_Decorative` is declared in `lore-page.tsx` with `preload: false`: the
  universe route imports all three page modules, so a preload would be sent on
  Dune and Doomsday too. Licence: SIL OFL 1.1 (google/fonts
  `ofl/cinzeldecorative/OFL.txt`, checked 3 Dec 2026). The home and `/spotlight`
  Middle-earth panel uses the same lettering since 3 Dec 2026: `loreTitleFace`
  (Cinzel Decorative 400, `preload: false`) in `features/spotlight-fonts.ts`, the
  page's 0.1em tracking and `--me-burnish` fill, its low warm light and the dimmed
  band. Its capitals' advance widths (`CINZEL_DECORATIVE_400` in
  `spotlight-type.ts`) were read with fontTools from the Latin subset next/font
  downloads (`.next/dev/static/media`; there are two "Cinzel Decorative Regular"
  files and one holds no Latin glyphs: check `getBestCmap()` covers A to Z). If the
  page's title face or tracking changes, change the panel in the same commit.
- The ring shader (`ring-3d.tsx`) has ONE low key light from below-front, a faint
  fill from above, and the inscription always at least `lit(0.34)`. The verse
  strip is Alcarin Tengwar (OFL) drawn at `scale(x, 1.8)`, skewed `-0.62`, then
  thinned with a `destination-out` 1.1px stroke; at 1.8 the em box is 115 of the
  128px row, so no stroke reaches the other row. Judge it by enlarging the lockup
  in devtools (`font-size: 80svh` on the lockup) with the tab fronted: at hero size
  the ring is about 130px and the pane's scaled screenshot shows no detail.
- Contrast is measured with a canvas: draw the still with the same CSS `filter`
  (`ctx.filter` takes CSS filter syntax), paint the shade gradients, and compare
  each copy element's colour with the brightest pixel under its box. The stills
  come through `/tmdb-img` in the dev pane (TMDB is blocked there), so they are
  same-origin and readable; from `image.tmdb.org` the canvas would be tainted.
- Known exception: the journey stills are TMDB `w1280` shown full-bleed (2634px at
  2174 wide with the settle scale). They are graded dark and soft; `original` would
  cost several MB a page. Revisit if the stills ever become the subject.

## Interstellar: the science template (9 Dec 2026)

`/universe/interstellar` is a universe with a fourth template, `"science"`
(`ScienceUniverse` in `src/lib/universes/types.ts`, data in `interstellar.ts`): one
film explained with the title page's live black hole. Page:
`components/features/universe/science/`; credits and figures:
`server/services/universes/film.ts`; the time-dilation maths: `src/lib/interstellar/`
(tested). Every `kind`/template switch has a branch: the route, `SpotlightPanel`
(`SciencePanel`, the still SVG `HoleDrawing` + the wordmark, no WebGL),
`spotlightTheme` (`.science`, `scienceFace`), `featureActionLabel` ("Explore the
black hole") and the snapshot script.
- **The renderer is another owner's** (`title-theme/black-hole/`). Import ONLY from its
  public entry, `@/components/features/title-theme/black-hole` (`index.ts`: renderer,
  camera rig, inputs; no React, no CSS). Never import that folder's React wrapper (it is
  tied to the title hero's logo band and scroll fade). `science/hole-canvas.tsx` is the
  page's own driver.
- **Rebuilt 10 Dec 2026 as "The Science of Black Holes, ft. Interstellar"** (owner
  ask; report `.superpowers/sdd/2026-12-07-title-looks/science-page-report.md`). The
  first section is the live model as a labelled diagram (`science/explorer.tsx`): seven
  markings placed from `science/markings.ts` (shadow, event horizon, photon ring/far side
  of the disk, disk inner edge, Einstein ring, ergosphere, Miller's planet), one card per
  marking (prev/next), and three controls: Spin (none / 0.6 the film's images / near-max
  Gargantua; spin is drawn as overlay lines, the live model stays NON-spinning), Light (as
  filmed vs Doppler + gravitational shift), Orbit (a slider with live time dilation from
  `src/lib/interstellar/kerr.ts`), plus a scale comparison. The film section follows,
  then Sources. The old five-step scroll explainer (`hole-stage`, `stage-controls`,
  `stage-target`, `dilation-calculator`, `equation`) is gone.
- **Spin figure:** the page solves the circular-orbit formula for the film's 61,362x
  (1 h = 7 y) and labels the result (about 1.33e-14 below maximal) as its own
  calculation. "0.6 x 10^-14" is NOT the right input, and 0.6 is the spin of the film's
  images, a different number.
- **The first frame waits for the shader compile.** Screenshot scripts must wait for
  `[data-hole-canvas][data-ready]` before judging the model, or they shoot the fallback.
- **ONE TMDB call.** `getFilmData` sends exactly the endpoint, params, namespace and
  TTL `hydrateEntries` sends, so `assertUniverseData` fills the cache it reads. Keep
  them identical or the page doubles its calls.
- Facts on the page are paraphrased from the 2015 CQG paper and Thorne's book and
  listed under Sources. The model is NON-spinning; the copy says so wherever it
  matters. Do not describe it as the film's render.
- Font advance widths for the panel word (`science/science-type.ts`) were measured in
  the browser with canvas `measureText` (no fontTools needed): load the page, read
  the wordmark's computed `font-family`, measure at 1000px.
- Panel figure labels must not contain an apostrophe: `spotlight-preview.test.tsx`
  compares the snapshot string with the HTML, where `'` is escaped.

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
