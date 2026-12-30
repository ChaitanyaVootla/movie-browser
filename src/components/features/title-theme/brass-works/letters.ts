/** The title's four letters, each on its own canvas, so that each can answer the beat in its own way; and their soft shape for the shadow on the works. */
import { PAINTED_ONCE } from "../kit";

export interface Piece {
  canvas: HTMLCanvasElement;
  /** Box in shares of the logo's picture. */
  x: number;
  y: number;
  w: number;
  h: number;
}

const INK = 128;

/** Numbers every separate shape of the picture, from left to right; soft edges go to the nearest one. 0 = nothing. */
export function labelShapes(alpha: ArrayLike<number>, w: number, h: number): { id: Uint8Array; count: number } {
  const raw = new Int32Array(w * h);
  const found: { n: number; size: number; left: number }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (raw[i] || alpha[i] <= INK) continue;
    const n = found.length + 1;
    let [size, left] = [0, w];
    raw[i] = n;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      const x = j % w;
      size++;
      left = Math.min(left, x);
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) {
        if (k < 0 || k >= w * h || raw[k] || alpha[k] <= INK) continue;
        raw[k] = n;
        stack.push(k);
      }
    }
    found.push({ n, size, left });
  }
  const kept = found.filter((f) => f.size > w * h * 0.004).sort((a, b) => a.left - b.left);
  const rank = new Uint8Array(found.length + 1);
  kept.forEach((f, i) => (rank[f.n] = i + 1));
  let id = Uint8Array.from(raw, (n) => rank[n]);
  for (let pass = 0; pass < 4; pass++) {
    const next = id.slice();
    for (let i = 0; i < w * h; i++) {
      if (id[i] || !alpha[i]) continue;
      const x = i % w;
      next[i] = (x > 0 && id[i - 1]) || (x < w - 1 && id[i + 1]) || (i >= w && id[i - w]) || (i + w < w * h && id[i + w]) || 0;
    }
    id = next;
  }
  return { id, count: kept.length };
}

/** Cuts the picture into its letters; null when it does not fall into two to eight of them. */
export function cutLetters(image: HTMLImageElement): { pieces: Piece[]; alpha: Uint8ClampedArray; w: number; h: number } | null {
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const all = document.createElement("canvas");
  [all.width, all.height] = [w, h];
  const g = all.getContext("2d", PAINTED_ONCE);
  if (!g || !w || !h) return null;
  g.drawImage(image, 0, 0);
  const px = g.getImageData(0, 0, w, h);
  const alpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = px.data[i * 4 + 3];
  const { id, count } = labelShapes(alpha, w, h);
  if (count < 2 || count > 8) return null;
  const pieces: Piece[] = [];
  for (let n = 1; n <= count; n++) {
    let [l, t, r, b] = [w, h, 0, 0];
    for (let i = 0; i < w * h; i++) {
      if (id[i] !== n) continue;
      const [x, y] = [i % w, (i / w) | 0];
      [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x + 1), Math.max(b, y + 1)];
    }
    const c = document.createElement("canvas");
    [c.width, c.height] = [r - l, b - t];
    const cg = c.getContext("2d", PAINTED_ONCE);
    if (!cg) return null;
    const part = cg.createImageData(r - l, b - t);
    for (let y = t; y < b; y++) {
      for (let x = l; x < r; x++) {
        const i = y * w + x;
        if (id[i] !== n) continue;
        part.data.set(px.data.subarray(i * 4, i * 4 + 4), ((y - t) * (r - l) + x - l) * 4);
      }
    }
    cg.putImageData(part, 0, 0);
    pieces.push({ canvas: c, x: l / w, y: t / h, w: (r - l) / w, h: (b - t) / h });
  }
  return { pieces, alpha, w, h };
}

function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = src;
  for (const [step, n, lines, stride] of [[1, w, h, w], [w, h, w, 1]] as const) {
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(w * h);
      for (let l = 0; l < lines; l++) {
        let sum = 0;
        for (let k = -r; k < n + r; k++) {
          if (k + r < n) sum += a[l * stride + (k + r) * step];
          if (k - r - 1 >= 0) sum -= a[l * stride + (k - r - 1) * step];
          if (k >= 0 && k < n) out[l * stride + k * step] = sum / (2 * r + 1);
        }
      }
      a = out;
    }
  }
  return a;
}

/** Two blurred copies of the letters (near, wide) in one picture with a margin: a tenth at the sides, three tenths above and below. */
export function softShape(alpha: ArrayLike<number>, w: number, h: number): { data: Uint8Array; w: number; h: number } {
  const W = 200;
  const H = Math.max(8, Math.round((W * h * 1.6) / (w * 1.2)));
  const src = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = Math.floor((((x + 0.5) / W) * 1.2 - 0.1) * w);
      const v = Math.floor((((y + 0.5) / H) * 1.6 - 0.3) * h);
      if (u >= 0 && v >= 0 && u < w && v < h) src[y * W + x] = alpha[v * w + u] / 255;
    }
  }
  const [near, wide] = [blur(src, W, H, 1), blur(src, W, H, 5)];
  const data = new Uint8Array(W * H * 2);
  for (let i = 0; i < W * H; i++) {
    data[i * 2] = near[i] * 255;
    data[i * 2 + 1] = wide[i] * 255;
  }
  return { data, w: W, h: H };
}

/** How each letter takes a beat: the L dips on its foot, the O turns a hair, the K leans back, the I hops. */
const WAYS: readonly { origin: string; move: (k: number) => string }[] = [
  { origin: "6% 96%", move: (k) => `rotate(${0.42 * k}deg)` },
  { origin: "50% 50%", move: (k) => `rotate(${-0.75 * k}deg)` },
  { origin: "12% 98%", move: (k) => `skewX(${-0.5 * k}deg)` },
  { origin: "50% 100%", move: (k) => `translateY(${-1.15 * k}px)` },
];

/** One answer to a beat: `k` 1 = a hair, 6 = a jolt. */
export function nudge(letters: readonly HTMLCanvasElement[], k: number, turn: number): void {
  letters.forEach((el, i) => {
    const way = WAYS[(i + (letters.length === 4 ? 0 : turn)) % WAYS.length];
    const s = (turn % 2 ? 1 : -0.8) * k;
    el.style.transformOrigin = way.origin;
    const big = k > 2;
    el.animate(
      [{ transform: "none" }, { transform: way.move(i === 3 ? Math.abs(s) : s), offset: big ? 0.1 : 0.16, easing: "ease-in-out" }, { transform: way.move((i === 3 ? 0.25 : -0.38) * s), offset: 0.38, easing: "ease-in-out" }, { transform: way.move(0.12 * s), offset: 0.66 }, { transform: "none" }],
      { duration: big ? 620 : 330, delay: i * 14, easing: "ease-out" },
    );
  });
}
