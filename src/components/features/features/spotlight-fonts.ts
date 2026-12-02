import { Big_Shoulders, Cinzel, Gruppo } from "next/font/google";

/**
 * Display faces for the home Spotlight panels: the same families the pages
 * themselves use (year in review and the prep page: Big Shoulders; the Dune
 * guide: Gruppo; Middle-earth: Cinzel).
 *
 * `preload: false` is the point. A font declared in a module the home page
 * imports would otherwise be preloaded on every home view whether or not its
 * panel is rendered. Without the preload hint the browser fetches a font file
 * only when text on the page uses it, so only the faces of the (at most two)
 * rendered panels are requested.
 */
export const condensedFace = Big_Shoulders({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-spot-condensed",
  preload: false,
});

export const duneFace = Gruppo({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-spot-dune",
  preload: false,
});

export const loreFace = Cinzel({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-spot-lore",
  preload: false,
});
