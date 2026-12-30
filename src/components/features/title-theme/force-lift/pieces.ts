/** The wordmark taken apart: big letters that stand in the water, and the pieces above that rest on them. Pure. */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  area: number;
}
export interface Piece extends Omit<Box, "area"> {
  /** Stands on the ground line; the others lie above. */
  letter: boolean;
  /** Labels it is made of. */
  of: readonly number[];
}
export interface Atlas {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  /** Per piece, its padded cell in shares: u0, v0, u1, v1. */
  cells: readonly (readonly [number, number, number, number])[];
}

/** Clear pixels round every piece in the atlas, so that its soft edge has room. */
export const PAD = 4;
const INK = 110;

/** Connected shapes of the alpha; labels start at 1. The soft rim goes to the shape it touches. */
export function labelShapes(alpha: ArrayLike<number>, w: number, h: number): { labels: Int32Array; boxes: Box[] } {
  const labels = new Int32Array(w * h);
  const boxes: Box[] = [];
  const stack: number[] = [];
  const take = (i: number, n: number) => {
    if (labels[i] || alpha[i] <= INK) return;
    labels[i] = n;
    stack.push(i);
  };
  for (let i = 0; i < w * h; i++) {
    if (labels[i] || alpha[i] <= INK) continue;
    const box: Box = { left: w, top: h, right: 0, bottom: 0, area: 0 };
    const n = boxes.push(box);
    take(i, n);
    for (let p = stack.pop(); p !== undefined; p = stack.pop()) {
      const x = p % w;
      const y = (p - x) / w;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x + 1);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y + 1);
      box.area++;
      if (x > 0) take(p - 1, n);
      if (x < w - 1) take(p + 1, n);
      if (y > 0) take(p - w, n);
      if (y < h - 1) take(p + w, n);
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const from = labels.slice();
    for (let i = 0; i < w * h; i++) {
      if (from[i] || !alpha[i]) continue;
      const x = i % w;
      labels[i] = (x > 0 && from[i - 1]) || (x < w - 1 && from[i + 1]) || (i >= w && from[i - w]) || (i < w * (h - 1) && from[i + w]) || 0;
    }
  }
  return { labels, boxes };
}

const join = (boxes: readonly Box[], of: readonly number[], letter: boolean): Piece => ({
  left: Math.min(...of.map((i) => boxes[i].left)),
  top: Math.min(...of.map((i) => boxes[i].top)),
  right: Math.max(...of.map((i) => boxes[i].right)),
  bottom: Math.max(...of.map((i) => boxes[i].bottom)),
  letter,
  of: of.map((i) => i + 1),
});

/** Letters left to right, then what lies above them from low to high. Empty when it is not such a wordmark. */
export function sortPieces(boxes: readonly Box[], w: number, h: number): Piece[] {
  const at = boxes.map((_, i) => i).filter((i) => boxes[i].area > w * h * 0.0004);
  const big = at.filter((i) => boxes[i].bottom > h * 0.9 && boxes[i].bottom - boxes[i].top > h * 0.4);
  if (big.length < 4) return [];
  const rows: number[][] = [];
  const upper: Piece[] = [];
  for (const i of at.filter((k) => !big.includes(k)).sort((a, b) => boxes[a].left - boxes[b].left)) {
    // A rule is a piece of its own; small letters move with their line.
    if (boxes[i].right - boxes[i].left > w * 0.3) {
      upper.push(join(boxes, [i], false));
      continue;
    }
    const row = rows.find((r) => boxes[r[0]].top < boxes[i].bottom && boxes[r[0]].bottom > boxes[i].top);
    if (row) row.push(i);
    else rows.push([i]);
  }
  upper.push(...rows.map((r) => join(boxes, r, false)));
  upper.sort((a, b) => b.bottom - a.bottom);
  return [...big.sort((a, b) => boxes[a].left - boxes[b].left).map((i) => join(boxes, [i], true)), ...upper];
}

/** Every piece alone in its cell, colour already multiplied by alpha. */
export function packAtlas(rgba: ArrayLike<number>, w: number, labels: Int32Array, pieces: readonly Piece[], width = 512): Atlas {
  const spots: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let row = 0;
  const wide = Math.max(width, ...pieces.map((p) => p.right - p.left + 2 * PAD));
  for (const p of pieces) {
    const [pw, ph] = [p.right - p.left + 2 * PAD, p.bottom - p.top + 2 * PAD];
    if (x + pw > wide) {
      x = 0;
      y += row;
      row = 0;
    }
    spots.push({ x, y });
    x += pw;
    row = Math.max(row, ph);
  }
  const h = y + row;
  const data = new Uint8ClampedArray(wide * h * 4);
  const rows = labels.length / w;
  pieces.forEach((p, k) => {
    for (let sy = Math.max(0, p.top - PAD); sy < Math.min(rows, p.bottom + PAD); sy++) {
      for (let sx = Math.max(0, p.left - PAD); sx < Math.min(w, p.right + PAD); sx++) {
        const i = sy * w + sx;
        if (!p.of.includes(labels[i])) continue;
        const a = rgba[i * 4 + 3];
        const o = ((spots[k].y + sy - p.top + PAD) * wide + spots[k].x + sx - p.left + PAD) * 4;
        for (let c = 0; c < 3; c++) data[o + c] = (rgba[i * 4 + c] * a) / 255;
        data[o + 3] = a;
      }
    }
  });
  const cells = pieces.map((p, k) => {
    const s = spots[k];
    return [s.x / wide, s.y / h, (s.x + p.right - p.left + 2 * PAD) / wide, (s.y + p.bottom - p.top + 2 * PAD) / h] as const;
  });
  return { data, w: wide, h, cells };
}
