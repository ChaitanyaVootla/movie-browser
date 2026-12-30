/** What stands on the wall for whoever looks closely (pure): three scrawls made of strokes, in a box one high. */
type Stroke = readonly [ax: number, ay: number, bx: number, by: number];

const GLYPHS: Record<string, readonly Stroke[]> = {
  R: [[0.04, 1, 0, 0], [0, 0, 0.46, 0.13], [0.46, 0.13, 0.42, 0.42], [0.42, 0.42, 0.02, 0.54], [0.12, 0.52, 0.56, 1.04]],
  A: [[0, 1, 0.3, -0.02], [0.3, -0.02, 0.58, 1.02], [0.1, 0.68, 0.5, 0.6]],
  C: [[0.54, 0.14, 0.26, 0.02], [0.26, 0.02, 0.02, 0.44], [0.02, 0.44, 0.2, 0.98], [0.2, 0.98, 0.56, 0.86]],
  H: [[0.02, -0.03, 0.04, 1], [0.52, 0.02, 0.5, 1.05], [0.02, 0.52, 0.53, 0.46]],
  E: [[0.03, 0, 0.02, 1], [0.01, 0.02, 0.5, -0.04], [0.02, 0.5, 0.42, 0.45], [0.02, 1, 0.54, 0.95]],
  I: [[0.12, 0, 0.1, 1]],
  O: [[0.3, 0, 0.02, 0.3], [0.02, 0.3, 0.06, 0.78], [0.06, 0.78, 0.36, 1], [0.36, 1, 0.62, 0.7], [0.62, 0.7, 0.58, 0.2], [0.58, 0.2, 0.26, 0.01]],
  U: [[0.02, 0, 0.04, 0.74], [0.04, 0.74, 0.28, 1], [0.28, 1, 0.52, 0.76], [0.52, 0.76, 0.54, -0.03]],
  "2": [[0.03, 0.2, 0.26, 0], [0.26, 0, 0.48, 0.24], [0.48, 0.24, 0, 1], [0, 1, 0.54, 0.97]],
  "1": [[0.02, 0.2, 0.2, 0], [0.2, 0, 0.19, 1]],
  B: [[0.03, 0, 0.03, 1], [0.03, 0, 0.42, 0.14], [0.42, 0.14, 0.38, 0.42], [0.38, 0.42, 0.04, 0.5], [0.04, 0.5, 0.52, 0.66], [0.52, 0.66, 0.46, 0.92], [0.46, 0.92, 0.03, 1]],
};
const WIDE: Record<string, number> = { I: 0.42, "1": 0.46 };

/** All strokes in one row, and for each word its first, its end and how wide it is. */
export function scrawls(words: readonly string[]) {
  const strokes: Stroke[] = [];
  const spans = words.map((word) => {
    const from = strokes.length;
    let x = 0;
    for (const letter of word) {
      for (const [ax, ay, bx, by] of GLYPHS[letter] ?? []) strokes.push([ax + x, ay, bx + x, by]);
      x += WIDE[letter] ?? 0.8;
    }
    return { from, to: strokes.length, wide: x };
  });
  return { strokes, spans };
}

export const WORDS = scrawls(["RACHE", "IOU", "221B"]);
