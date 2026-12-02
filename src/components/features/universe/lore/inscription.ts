/**
 * The Ring inscription in Tengwar (Black Speech mode), as private-use code points
 * for the Alcarin Tengwar font. The sequence is taken verbatim from the sample
 * texts shipped with that font ("The Ring Verse (Black Speech)"); it was not
 * transcribed by hand. Regenerate with scripts/spike/gen-inscription.cjs.
 *
 * Font: Alcarin Tengwar by Toshi Omagari, SIL Open Font License 1.1
 * (public/fonts/alcarin-tengwar/OFL.txt).
 *
 * On the Ring the verse runs in two lines: the first two phrases round the
 * outside of the band, the last two round the inside.
 */
export const INSCRIPTION_FONT = {
  family: "Alcarin Tengwar",
  url: "/fonts/alcarin-tengwar/AlcarinTengwar-Regular.woff2",
} as const;

/** First line: "one ring to rule them all, one ring to find them". */
export const INSCRIPTION_OUTER = "\ue01a\ue040 \ue010\ue027\ue040\ue007 \ue004\ue014\ue04a\ue005\ue000\ue040\ue022\ue04a\ue003\ue04a\ue04a \u2e31 \ue01a\ue040 \ue010\ue027\ue040\ue007 \ue007\ue005\ue04f\ue044\ue000\ue040\ue022\ue04a \u2e31";

/** Second line: "one ring to bring them all, and in the darkness bind them". */
export const INSCRIPTION_INNER = "\ue01a\ue040 \ue010\ue027\ue040\ue007 \ue008\ue020\ue003\ue040\ue000\ue040\ue022\ue04a\ue003\ue04a\ue04a \u2e31 \ue01f\ue040 \ue005\ue014\ue04a\ue026\ue011\ue04a\ue01a\ue044\ue02e\ue044 \ue003\ue020\ue001\ue04f\ue044\ue000\ue040\ue022\ue040 :";
