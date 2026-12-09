import type { FaceMetrics } from "@/components/features/features/spotlight-type";

/**
 * Lexend Exa at weight 200: advance widths (em) of the capitals the
 * Interstellar wordmark uses, so the Spotlight panel can set the word in an
 * SVG exactly as wide as its box (see spotlight-type.ts for why).
 *
 * Measured 9 Dec 2026 in Edge with canvas `measureText` on the woff2 next/font
 * serves (`200 1000px "Lexend Exa"`, width / 1000), and the capital height from
 * `actualBoundingBoxAscent` of "H". Kerning is ignored, as for the other faces.
 */
export const LEXEND_EXA_200: FaceMetrics = {
  advances: {
    A: 0.764,
    E: 0.709,
    I: 0.562,
    L: 0.645,
    N: 0.912,
    R: 0.753,
    S: 0.717,
    T: 0.625,
  },
  /** The mean advance of A to Z. */
  fallback: 0.79,
  capHeight: 0.703,
};
