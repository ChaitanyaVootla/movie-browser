/**
 * Glyph advance widths for the home Spotlight panels' display faces, so a word
 * can be set to EXACTLY the width of its panel.
 *
 * Why a table: fitting type to a box needs the word's width, and CSS cannot ask
 * for it. Each panel draws its word as SVG text with one explicit x position per
 * glyph (`layoutWord`), in a viewBox as wide as the word. The SVG scales to the
 * panel, so the word spans it at every size, in every browser, and the outline
 * twin (same positions) cannot drift from the plate.
 *
 * The numbers are advance widths in em, read from the font files next/font
 * downloads (fontTools, 2 Dec 2026): Big Shoulders at wght 900, Gruppo 400;
 * Cinzel Decorative 400 measured 3 Dec 2026 from its Latin subset.
 * Pair kerning is ignored (at most 1.6% of a word's width for the words in use).
 * A glyph that is not in a table gets that face's average advance.
 */

export interface FaceMetrics {
  advances: Readonly<Record<string, number>>;
  /** Used for a character the table does not have. */
  fallback: number;
  /** Height of a capital (and of a lining digit), in em. */
  capHeight: number;
}

/** Big Shoulders, weight 900: the year numerals and the prep wordmark. */
export const CONDENSED_900: FaceMetrics = {
  advances: {
    "0": 0.526,
    "1": 0.289,
    "2": 0.505,
    "3": 0.509,
    "4": 0.5335,
    "5": 0.5255,
    "6": 0.5175,
    "7": 0.4895,
    "8": 0.5195,
    "9": 0.5175,
    A: 0.512,
    B: 0.5015,
    C: 0.515,
    D: 0.5185,
    E: 0.4415,
    F: 0.434,
    G: 0.52,
    H: 0.5225,
    I: 0.249,
    J: 0.4835,
    K: 0.523,
    L: 0.4095,
    M: 0.8385,
    N: 0.6145,
    O: 0.5255,
    P: 0.5045,
    Q: 0.5255,
    R: 0.505,
    S: 0.506,
    T: 0.436,
    U: 0.5245,
    V: 0.522,
    W: 0.862,
    X: 0.4815,
    Y: 0.464,
    Z: 0.432,
    " ": 0.22,
    ":": 0.2685,
    "-": 0.4645,
    "&": 0.638,
    "'": 0.214,
    ".": 0.25,
  },
  fallback: 0.51,
  capHeight: 0.8,
};

/** Gruppo, weight 400: the Dune wordmark. */
export const GRUPPO_400: FaceMetrics = {
  advances: {
    A: 0.6587,
    B: 0.6875,
    C: 0.7271,
    D: 0.8154,
    E: 0.6357,
    F: 0.605,
    G: 0.7925,
    H: 0.6704,
    I: 0.5034,
    J: 0.5161,
    K: 0.6001,
    L: 0.5591,
    M: 0.8633,
    N: 0.7456,
    O: 0.8374,
    P: 0.5796,
    Q: 0.8374,
    R: 0.6133,
    S: 0.752,
    T: 0.6558,
    U: 0.7744,
    V: 0.6968,
    W: 0.875,
    X: 0.7007,
    Y: 0.5688,
    Z: 0.6519,
    " ": 0.2246,
    "-": 0.2944,
    ":": 0.1919,
  },
  fallback: 0.69,
  capHeight: 0.544,
};

/**
 * Cinzel Decorative, weight 400: the Middle-earth lockup, the same face as the
 * page's title (set as HTML text, sized from this). Capitals only: the lockup is
 * uppercase. Its decorative alternates (the swashed A, the tall E) share the
 * plain glyphs' advances.
 */
export const CINZEL_DECORATIVE_400: FaceMetrics = {
  advances: {
    A: 0.712,
    B: 0.594,
    C: 0.821,
    D: 0.838,
    E: 0.607,
    F: 0.579,
    G: 0.846,
    H: 0.813,
    I: 0.393,
    J: 0.339,
    K: 0.669,
    L: 0.401,
    M: 0.931,
    N: 0.841,
    O: 0.929,
    P: 0.62,
    Q: 0.919,
    R: 0.652,
    S: 0.549,
    T: 0.618,
    U: 0.783,
    V: 0.718,
    W: 0.954,
    X: 0.662,
    Y: 0.618,
    Z: 0.636,
    " ": 0.25,
    "-": 0.38,
    ":": 0.179,
    "'": 0.17,
  },
  fallback: 0.694,
  capHeight: 0.7,
};

/** Width in em of `text` as HTML text with CSS letter-spacing (added after every glyph). */
export function textWidthEm(text: string, face: FaceMetrics, letterSpacing = 0): number {
  return [...text].reduce(
    (sum, char) => sum + (face.advances[char] ?? face.fallback) + letterSpacing,
    0
  );
}

/** SVG user units per em. The panels set `font-size` to this. */
export const UNITS_PER_EM = 1000;

export interface WordLayout {
  /** The characters, one per x position. */
  chars: string[];
  /** Left edge of each glyph's advance box, in user units. */
  xs: number[];
  /** Width of the word: the viewBox width. */
  width: number;
}

/**
 * Positions for `text` set in `face` with `letterSpacing` (em) between glyphs.
 * No spacing is added after the last glyph, so the word ends where the box ends.
 */
export function layoutWord(text: string, face: FaceMetrics, letterSpacing = 0): WordLayout {
  const chars = [...text];
  const xs: number[] = [];
  let cursor = 0;
  chars.forEach((char, index) => {
    xs.push(Math.round(cursor * UNITS_PER_EM));
    cursor += face.advances[char] ?? face.fallback;
    if (index < chars.length - 1) cursor += letterSpacing;
  });
  return { chars, xs, width: Math.max(1, Math.round(cursor * UNITS_PER_EM)) };
}
