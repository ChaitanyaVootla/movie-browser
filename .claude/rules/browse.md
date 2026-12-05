# Browse page (`/browse`) — filters, URL, TMDB discover facts

Rebuilt Dec 6 2026. UI recipe: `DESIGN.md` → Browse page. Caching model (ISR
shell + client URL sync + edge-cached GET `/browse/results`): `performance.md`
item 18 — unchanged by the rebuild; do not add `searchParams` to the page.

## Files

| File | Role |
|------|------|
| `src/lib/discover.ts` | `DiscoverParams`, URL ⇄ params (`buildBrowseUrl` / `browseParamsFromSearch`), sort lists, `RATING_SORT_VOTE_FLOOR` |
| `src/lib/discover-results.ts` | the ONE canonical query for `/browse/results` (sorted id lists, sorted+deduped code lists); anything else is a cacheable 400 |
| `src/server/actions/discover.ts` | Zod schema + `toTMDBParams` (genre AND/OR, pipe lists, vote floor on rating sorts, `watch_region` default) |
| `src/lib/browse/{options,state,lenses,describe}.ts` | choice tables, pure state transforms, quick picks, auto title + chips (tested in `browse.test.ts`) |
| `src/lib/browse/services.ts` | provider-name folding (channels, ad tiers, Premium/Essential, Plus vs +), shared by the filter list and the details rows |
| `src/server/services/browse-options.ts` + `src/app/browse/options/route.ts` | services for a region + curated studio/network logos, GET, edge-cached a day |
| `src/server/actions/browse.ts` | keyword/studio search, id → name lookup for shared URLs |
| `src/components/features/browse/*` | panel, header, mobile draft drawer, primitives, `range-slider.tsx` + `range-sections.tsx` (year / score / length), `view-switch.tsx` (Posters / Wide / Details), `details-list.tsx` (lazy) |
| `src/server/services/browse-extras.ts` + `src/app/browse/extras/route.ts` + `src/lib/browse/extras-query.ts` | what the Details view adds per page of 20: one-liner (else a cut overview), runtime / seasons, IMDb + RT, services in the region. GET, canonical ids only, edge-cached 6h |

## TMDB discover facts (verified against the API, Dec 2026)

- `with_genres` **comma = AND, pipe = OR**. "Any" mode sends pipes.
- Pipe = OR also works for `with_networks`, `with_companies`, `with_status`,
  `with_type`, `certification`, `with_watch_monetization_types`.
- Totals cap at **20,001** → show "20,000+ titles".
- Sorting by `vote_average` without a vote floor surfaces 1-vote titles; we add
  `vote_count.gte` (300 movies / 150 series) unless the user set one.
- `with_watch_providers` / monetization need `watch_region`; we default it to the
  viewer's country (`selectCountryOverride`), else `FALLBACK_COUNTRY` ("IN",
  `layout/country-selector.tsx`), the same fallback as the navbar's country.
- `/watch/providers/{movie|tv}?watch_region=XX` `display_priorities` rank add-on
  channels above the services ("HBO Max Amazon Channel" 16th, "HBO Max" 156th in
  the US). `browse-options.ts` gives a service the best rank of itself and its
  channels, drops channels, JustWatch tiers, ad tiers and the Amazon Video /
  Apple TV Store twins, and folds "Premium/Essential" tiers into one tile.
- Network/company ids used for the logo grids are in `src/lib/browse/options.ts`
  (each checked to have a logo). Swap ids there, nowhere else.

## Gotchas

- `/browse/results` drops `overview` from every item (payload size), so the
  Details view gets its text from `/browse/extras` (hook first, else the PG
  overview cut to 280 chars). A title not in our database has neither; the row
  still shows the discover data.
- `/browse/extras` is READ-ONLY Postgres (four bounded queries, ≤40 ids): no
  TMDB, no hydration, no AI, so a crawler hitting it costs nothing big. Keep it
  that way. Its canonical query is `URLSearchParams` form (commas as `%2C`),
  built by `browseExtrasQuery` on both sides; anything else is a cacheable 400.
- The score cap is the URL key `max_rating` (`vote_average.lte`, only when < 10);
  the floor stays `min_rating`. Range sliders treat the ends of their scale as
  "no limit" and clear that side.

- Flag emoji do not render on Windows (they show as "US"): country labels are
  names only.
- Wordmark logos are dark on transparent: they need the white plate.
- The page HTML and hydration render the defaults; the URL is applied after
  mount (`BrowseUrlSync`). Derive state from it during render, not in an effect
  (`react-hooks/set-state-in-effect` lint).
- `/browse/options` and `/browse/extras` are excluded from page-view tracking in
  `src/proxy.ts` and disallowed in `robots.txt`, like `/browse/results`.

See also: `performance.md` (item 18), `seo-search-console.md` (`/browse?…` is
disallowed for crawlers), `DESIGN.md` → Browse page.
