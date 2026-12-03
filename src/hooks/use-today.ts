import { useMounted } from "@/hooks/use-mounted";
import { todayString } from "@/lib/release-state";

/**
 * Today's calendar day ("YYYY-MM-DD") for anything a client component derives
 * from the date: "Coming Dec 16", "In theaters", "Releases" vs "Released".
 *
 * The pages these render on are ISR-cached for hours, so the day must never be
 * read during the server render or the first client render: the cached HTML
 * would keep saying "Coming" after the film is out, and a text that differs at
 * hydration is React #418 (the whole tree re-renders on the client).
 *
 * - Before mount (server HTML and the hydration render) it returns `ssrDay`:
 *   the day the SERVER rendered the page, handed down as a prop, so both renders
 *   print the same text. With no `ssrDay` it returns null, and the caller shows
 *   nothing date-relative (see `getReleaseInfo(…, null)`).
 * - After mount it returns the viewer's own day, so a cached page corrects
 *   itself: a release date that passed while the page sat in the cache flips
 *   to "Released" on load.
 */
export function useToday(ssrDay?: string | null): string | null {
  const mounted = useMounted();
  return mounted ? todayString() : (ssrDay ?? null);
}
