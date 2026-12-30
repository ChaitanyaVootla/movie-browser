/** The logo taken apart into its letters, so each can be bound, lean and spring free. Pure but for `readLetters`. */
import { loadReadableCopy, readAlpha } from "../kit";

export interface LetterBox {
  /** Its value in `who`. */
  who: number;
  /** Logo px: first and one past the last column / row. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** One of the tall letters (the chain is wound through these); the small line under them only jumps. */
  tall: boolean;
}
export interface LogoLetters {
  image: HTMLImageElement;
  w: number;
  h: number;
  /** Per logo pixel: which letter it belongs to (0 = none). */
  who: Uint8Array;
  boxes: LetterBox[];
}

const INK = 110;
const TALL = 0.45;

/** Where two letters touch, the cheapest way down between them: one column per row. */
export function seam(alpha: ArrayLike<number>, w: number, box: { x0: number; x1: number; y0: number; y1: number }): number[] {
  const a = Math.round(box.x0 + (box.x1 - box.x0) * 0.28);
  const b = Math.round(box.x0 + (box.x1 - box.x0) * 0.72);
  const n = b - a;
  let cost = new Float64Array(n);
  const from: Int16Array[] = [];
  for (let y = box.y0; y < box.y1; y++) {
    const next = new Float64Array(n);
    const back = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      let k = i;
      if (i > 0 && cost[i - 1] < cost[k]) k = i - 1;
      if (i < n - 1 && cost[i + 1] < cost[k]) k = i + 1;
      back[i] = k;
      next[i] = cost[k] + alpha[y * w + a + i] + 0.5 + Math.abs(k - i) * 2;
    }
    cost = next;
    from.push(back);
  }
  let i = cost.indexOf(Math.min(...cost));
  const out = new Array<number>(from.length);
  for (let r = from.length - 1; r >= 0; r--) {
    out[r] = a + i;
    i = from[r][i];
  }
  return out;
}

export function splitLetters(alpha: ArrayLike<number>, w: number, h: number): { who: Uint8Array; boxes: LetterBox[] } {
  const who = new Uint8Array(w * h);
  const boxes: LetterBox[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h && boxes.length < 60; start++) {
    if (who[start] || alpha[start] < INK) continue;
    const id = boxes.length + 1;
    const box = { who: id, x0: w, y0: h, x1: 0, y1: 0, tall: false };
    let size = 0;
    who[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop() ?? 0;
      const x = p % w;
      const y = (p / w) | 0;
      size++;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x + 1);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y + 1);
      for (const [q, ok] of [
        [p - 1, x > 0],
        [p + 1, x < w - 1],
        [p - w, y > 0],
        [p + w, y < h - 1],
      ] as const)
        if (ok && !who[q] && alpha[q] >= INK) {
          who[q] = id;
          stack.push(q);
        }
    }
    box.tall = box.y1 - box.y0 > h * TALL;
    // A speck keeps its number (it is drawn with the rest) but is no letter: folded into the box list as a small one.
    if (size > 0) boxes.push(box);
  }
  const widths = boxes.filter((b) => b.tall).map((b) => b.x1 - b.x0).sort((a, b) => a - b);
  const usual = widths[Math.floor((widths.length - 1) / 2)] ?? 0;
  for (const box of boxes.slice()) {
    if (!box.tall || box.x1 - box.x0 < usual * 1.6 || boxes.length > 250) continue;
    const cut = seam(alpha, w, box);
    const id = boxes.length + 1;
    const right = { ...box, who: id, x0: w };
    box.x1 = 0;
    for (let y = box.y0; y < box.y1; y++)
      for (let x = right.x1 - 1; x >= box.x0; x--) {
        if (who[y * w + x] !== box.who) continue;
        if (x > cut[y - box.y0]) {
          who[y * w + x] = id;
          right.x0 = Math.min(right.x0, x);
        } else box.x1 = Math.max(box.x1, x + 1);
      }
    boxes.push(right);
  }
  // Soft edges belong to the nearest letter.
  let edge: number[] = [];
  for (let p = 0; p < w * h; p++) if (who[p]) edge.push(p);
  for (let ring = 0; ring < 5; ring++) {
    const next: number[] = [];
    for (const p of edge) {
      const x = p % w;
      for (const [q, ok] of [
        [p - 1, x > 0],
        [p + 1, x < w - 1],
        [p - w, p >= w],
        [p + w, p < w * (h - 1)],
      ] as const)
        if (ok && !who[q]) {
          who[q] = who[p];
          next.push(q);
        }
    }
    edge = next;
  }
  return { who, boxes };
}

/** Reads the logo on screen; null without readable pixels or tall letters (the chain then simply ends at the title). */
export async function readLetters(shown: HTMLImageElement): Promise<LogoLetters | null> {
  const image = await loadReadableCopy(shown, "chain");
  if (!image) return null;
  const w = Math.min(640, image.naturalWidth);
  const h = Math.round((w * image.naturalHeight) / Math.max(1, image.naturalWidth));
  const alpha = readAlpha(image, w, h);
  if (!alpha) return null;
  const { who, boxes } = splitLetters(alpha, w, h);
  return boxes.some((b) => b.tall) ? { image, w, h, who, boxes } : null;
}
