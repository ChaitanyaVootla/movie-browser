import { Lexend_Exa, STIX_Two_Text } from "next/font/google";

/**
 * The Interstellar page's faces (both SIL Open Font License 1.1, Google Fonts):
 *
 * - Lexend Exa, a wide geometric sans, at hairline weights for the wordmark,
 *   the headings and the big figures: thin, wide-set capitals in the spirit of
 *   the film's titles, without copying its lettering.
 * - STIX Two Text, the face of scientific publishing, for the equations only.
 *
 * `preload: false` on both: the universe route imports every universe page's
 * module, so a preload would also be sent on Dune, Middle-earth and Doomsday.
 * The home and /spotlight panel declares its own copy of the display face
 * (`scienceFace` in features/spotlight-fonts.ts), like every other panel.
 */
export const scienceDisplay = Lexend_Exa({
  subsets: ["latin"],
  weight: ["200", "300"],
  display: "swap",
  variable: "--font-science-display",
  preload: false,
});

export const scienceMath = STIX_Two_Text({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-science-math",
  preload: false,
});
