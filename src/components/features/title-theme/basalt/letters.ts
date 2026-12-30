/** Cuts the logo into the shapes that stand by themselves, so that each can ride on the columns under it. */
import { PAINTED_ONCE, readAlpha } from "../kit";

const INK = 90;
const PAD = 6;

export interface Part {
  /** Its box in units (the logo is 500 wide): from the logo's left and up from the foot line. */
  left: number;
  right: number;
  low: number;
  high: number;
  /** Stands on the stone itself; the others are carried by those under them. */
  stands: boolean;
  /** Its place in the sheet, in shares: left, top, right, bottom. */
  at: [number, number, number, number];
}
export interface Cut {
  sheet: HTMLCanvasElement;
  parts: Part[];
  /** Share of the logo's height where the feet are. */
  sole: number;
}

/** Numbers the separate shapes; 0 = nothing. */
export function shapesOf(alpha: ArrayLike<number>, w: number, h: number): { id: Uint16Array; boxes: [number, number, number, number][] } {
  const id = new Uint16Array(w * h);
  const boxes: [number, number, number, number][] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (id[i] || alpha[i] <= INK) continue;
    const n = boxes.length + 1;
    const box: [number, number, number, number] = [w, h, 0, 0];
    id[i] = n;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop() ?? 0;
      const [x, y] = [j % w, (j / w) | 0];
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)];
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) {
        if (k < 0 || k >= w * h || id[k] || alpha[k] <= INK) continue;
        id[k] = n;
        stack.push(k);
      }
    }
    boxes.push(box);
  }
  return { id, boxes };
}

/** Which shapes move as one: small ones join the nearest large one, and everything over the tall letters stays together. */
export function groupsOf(boxes: readonly [number, number, number, number][], w: number, h: number): { of: number[]; count: number; sole: number } {
  const size = (b: readonly number[]) => (b[2] - b[0]) * (b[3] - b[1]);
  const big = boxes.map((b, i) => ({ b, i })).filter(({ b }) => size(b) > w * h * 0.0016);
  const sole = Math.max(0, ...big.map(({ b }) => b[3]));
  const tall = big.filter(({ b }) => b[3] - b[1] > h * 0.4);
  const brow = Math.min(h, ...tall.map(({ b }) => b[1]));
  const over = (b: readonly number[]) => (b[1] + b[3]) / 2 < brow;
  const lead = big.filter(({ b }) => !over(b));
  const of = boxes.map((b, i) => {
    if (tall.length && over(b)) return 0;
    const own = lead.findIndex((l) => l.i === i);
    if (own >= 0) return own + 1;
    let best = 0;
    let least = Infinity;
    lead.forEach(({ b: o }, k) => {
      const d = Math.hypot((b[0] + b[2] - o[0] - o[2]) / 2, (b[1] + b[3] - o[1] - o[3]) / 2);
      if (d < least) [best, least] = [k + 1, d];
    });
    return best;
  });
  return { of, count: lead.length + 1, sole };
}

/** Null when the logo cannot be read. */
export function cutLogo(image: HTMLImageElement): Cut | null {
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const alpha = w && h ? readAlpha(image, w, h) : null;
  if (!alpha) return null;
  const { id, boxes } = shapesOf(alpha, w, h);
  if (!boxes.length || boxes.length > 400) return null;
  const { of, count, sole } = groupsOf(boxes, w, h);
  const owner = new Int16Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) if (id[i]) owner[i] = of[id[i] - 1];
  // Soft edges belong to the shape beside them.
  for (let pass = 0; pass < 3; pass++) {
    const had = owner.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (had[i] >= 0 || !alpha[i]) continue;
        const from = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1].find((k) => k >= 0 && had[k] >= 0);
        if (from !== undefined) owner[i] = had[from];
      }
  }
  const box = Array.from({ length: count }, (): [number, number, number, number] => [w, h, 0, 0]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = owner[y * w + x];
      if (o < 0) continue;
      const b = box[o];
      [b[0], b[1], b[2], b[3]] = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x + 1), Math.max(b[3], y + 1)];
    }
  const used = box.map((b, n) => ({ b, n })).filter(({ b }) => b[2] > b[0]);
  // Rows of parts, one below the other, a little room round each.
  const places: [number, number][] = [];
  let [px, py, row, wide] = [PAD, PAD, 0, 0];
  for (const { b } of used) {
    const [pw, ph] = [b[2] - b[0], b[3] - b[1]];
    if (px + pw + PAD > Math.max(w, 512) * 1.1) [px, py, row] = [PAD, py + row + PAD * 2, 0];
    places.push([px, py]);
    px += pw + PAD * 2;
    row = Math.max(row, ph);
    wide = Math.max(wide, px);
  }
  const sheet = document.createElement("canvas");
  [sheet.width, sheet.height] = [wide, py + row + PAD];
  const g = sheet.getContext("2d", PAINTED_ONCE);
  const whole = document.createElement("canvas");
  [whole.width, whole.height] = [w, h];
  const wg = whole.getContext("2d", PAINTED_ONCE);
  if (!g || !wg) return null;
  wg.drawImage(image, 0, 0);
  const px4 = wg.getImageData(0, 0, w, h).data;
  const k = 500 / w;
  const parts = used.map(({ b, n }, i): Part => {
    const [pw, ph] = [b[2] - b[0], b[3] - b[1]];
    const data = g.createImageData(pw, ph);
    for (let y = 0; y < ph; y++)
      for (let x = 0; x < pw; x++) {
        const s = (y + b[1]) * w + x + b[0];
        if (owner[s] !== n) continue;
        const o = (y * pw + x) * 4;
        for (let c = 0; c < 4; c++) data.data[o + c] = px4[s * 4 + c];
      }
    const [x, y] = places[i];
    g.putImageData(data, x, y);
    return {
      left: (b[0] - 1) * k, right: (b[2] + 1) * k, low: (sole - b[3] - 1) * k, high: (sole - b[1] + 1) * k,
      stands: n > 0 && b[3] > sole - h * 0.05,
      at: [(x - 1) / sheet.width, (y - 1) / sheet.height, (x + pw + 1) / sheet.width, (y + ph + 1) / sheet.height],
    };
  });
  return { sheet, parts, sole: sole / h };
}
