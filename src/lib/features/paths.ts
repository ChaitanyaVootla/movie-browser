/**
 * Route facts for Spotlight: the section that holds the feature pages (universe
 * guides and the year in review). No imports on purpose: the navbar and the
 * bottom nav (client components on every route) read this file, and must not
 * pull the curated universe data into every page's JavaScript.
 */

export const SPOTLIGHT_PATH = "/spotlight";

/** The Spotlight index, a universe page, or a year in review page. */
export function isSpotlightPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === SPOTLIGHT_PATH ||
    pathname.startsWith(`${SPOTLIGHT_PATH}/`) ||
    pathname.startsWith("/universe/") ||
    pathname.startsWith("/year/")
  );
}
