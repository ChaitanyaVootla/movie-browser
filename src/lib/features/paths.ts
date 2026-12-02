/**
 * Route facts for Spotlight: the section that holds the feature pages (universe
 * guides, the year in review, and a country or a language in a year). No imports on purpose: the navbar and the
 * bottom nav (client components on every route) read this file, and must not
 * pull the curated universe data into every page's JavaScript.
 */

export const SPOTLIGHT_PATH = "/spotlight";

/**
 * The always-dark, full-bleed feature pages. On these the navbar is condensed
 * (nav-bar.tsx): a universe, a year in review, a country or a language in a year.
 */
const IMMERSIVE_PREFIXES = ["/universe/", "/year/", "/country/", "/language/"];

export function isImmersivePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return IMMERSIVE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** The Spotlight index or any page it leads to: the nav item is lit on all of them. */
export function isSpotlightPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === SPOTLIGHT_PATH ||
    pathname.startsWith(`${SPOTLIGHT_PATH}/`) ||
    isImmersivePath(pathname)
  );
}
