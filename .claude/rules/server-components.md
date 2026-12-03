---
paths:
  - "src/app/**/*.tsx"
  - "src/components/**/*.tsx"
---

# Server Components First

Default to Server Components (no "use client" directive).

## When to Add "use client"

Only add when you need:

- Event handlers (onClick, onChange)
- Hooks (useState, useEffect, custom hooks)
- Browser APIs (window, localStorage)
- Third-party client libraries

## Data Fetching Pattern

```tsx
// Server Component - GOOD
export default async function Page({ params }) {
  const data = await getData(params.id);
  return <Component data={data} />;
}

// Client Component with useEffect - BAD
("use client");
export default function Page({ params }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    getData(params.id).then(setData);
  }, []);
}
```

## Extract Client Islands

Keep client components small and focused:

```tsx
// page.tsx (Server)
export default async function MoviePage({ params }) {
  const movie = await getMovie(params.id);
  return (
    <article>
      <h1>{movie.title}</h1> {/* Server rendered */}
      <WatchlistButton movieId={movie.id} /> {/* Client island */}
    </article>
  );
}

// watchlist-button.tsx (Client)
("use client");
export function WatchlistButton({ movieId }) {
  const { toggleWatchlist } = useUserLibrary();
  return <Button onClick={() => toggleWatchlist(movieId)}>Add</Button>;
}
```

## Instant Loading with CDN Images

Detail pages render **real CDN images** instead of skeletons for instant perceived
navigation, via shell components inside `page.tsx`:

- CDN URLs are deterministic: `https://image.themoviebrowser.com/{movie|series}/{id}/backdrop.webp`
- Same URLs used in home carousel, so images are already cached
- `HeroBackdropShell` / `HeroLogoShell` need only the route ID — they render
  immediately while data-dependent content streams in via in-page Suspense.
- **A server-rendered `<img>` can fail before hydration, and React never replays
  that `error` event** (Dec 2026). The CDN logo for an obscure title is often
  missing (the bucket answers `403` with an XML body, not a 404), and the detail
  page even preloads it, so it fails before React attaches `onError`. The shell
  stayed in its "cdn" state, showed the browser's broken-image icon, and later
  showed the title as raw alt text once the streamed data arrived
  (`/movie/1716222/paket-santet`). Any plain `<img>` with an `onError` fallback
  that is in the server HTML must also check `img.complete && img.naturalWidth === 0`
  on mount: use `useMissedImageError(src, onError)`
  (`components/features/media/use-missed-image-error.ts`), as `HeroLogoShell`, `MediaBackdrop` and
  `HeroBackdropShell` do. `next/image` already handles this itself (it re-assigns
  `src` on mount when `onError` is set). Tests: `media/hero-image-fallback.test.tsx`.

## Dates under ISR: never read the clock in render (Dec 2026)

Home is cached for 4 hours, title pages for 1, person pages for 24, plus the CDN
on top. Anything a component derives from "today" (released or not, "Coming Dec
16", "In theaters", "Airs in 3 days", which credits are upcoming) is wrong in two
ways if it calls `new Date()` while rendering:

1. the cached HTML keeps yesterday's answer ("Releases" on a film that is out);
2. the hydration render computes a different text than the HTML it hydrates:
   React #418, and the whole tree re-renders on the client (see `performance.md`
   item 17b).

The pattern, used by every release-state surface:

- A server component passes `ssrDay={todayString()}` (`src/lib/release-state.ts`)
  to the client component.
- The client component calls `useToday(ssrDay)` (`src/hooks/use-today.ts`): the
  server's render day until mount (HTML and hydration agree), the viewer's own
  day after. So a page that sat in the cache past a release date corrects itself
  on load, and a no-JS reader sees text that was true when it was rendered.
- A client subtree with no server day (cards inside client carousels) calls
  `useToday()` and shows nothing date-relative until mount (`useCardBadge`).
- Pure helpers take `today` as a "YYYY-MM-DD" parameter (`getReleaseInfo`,
  `categorizeCredits`), so they are testable and cannot read the clock.
- Server-only text that is cached for long (meta descriptions, JSON-LD, the
  `.md` twins: a day at the edge, a week stale) uses wording that stays true
  after the date passes: a noun ("release date December 16, 2026"), or a stamp
  ("not released yet as of 2026-12-03"). Never a bare future-tense verb.

Two more traps found in the same pass:

- **`new Date("2026-12-16").toLocaleDateString()` prints December 15 west of
  UTC.** A date-only string parses as UTC midnight and is printed in local time,
  so every viewer in the Americas saw release, air and birth dates one day
  early, and the text differed from the UTC server's at hydration. Format a
  calendar day with `formatShortDate` / `formatLongDate` / `formatMonthYear`
  (`release-state.ts`: no `Date` parsing, no `Intl`, same text everywhere).
- **Compare calendar days, not instants.** `new Date(date) > new Date()` is false
  from 00:00 UTC on the day, which is the evening BEFORE in the Americas: a film
  dated tomorrow got the "Just Released" badge. Use `daysSince` / `isAfterToday`.

Pinned by `release-state.test.ts` and `media/release-pills.test.tsx` (the server
HTML follows `ssrDay` whatever the clock says; a stale page corrects on mount).

### Detail-page `loading.tsx` requires proxy status authority (June 2026)

A route with `loading.tsx` streams every response, and a streamed response is
locked to HTTP **200** before the page runs — `notFound()` (garbage IDs →
soft-404s at crawler scale) and `permanentRedirect()` (wrong-slug
canonicalization) silently stop producing status codes.

**Movie/series carry `loading.tsx` again since Jun 11 2026** (instant nav
skeletons) because their 404/308 resolution moved pre-render into the proxy:
`src/proxy.ts` + `src/server/proxy/media-resolver.ts` (LRU → indexed PG PK
lookup → 2s-capped TMDB check; definitively-missing ids rewrite to
`src/app/media-not-found/page.tsx`, which `notFound()`s pre-flush with a real
404). The pages' `generateMetadata` throws remain only as fallbacks for
proxy-bypassing requests (dev direct hits, tests, resolver fail-open).

**Do NOT add `loading.tsx` to any other status-throwing route** (e.g. person)
unless the proxy resolves its statuses the same way first. See
`.claude/rules/performance.md` "Status codes" for the full recipe + gotchas.
