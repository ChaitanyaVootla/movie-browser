/** Paints the envelope's sheets once: paper from one offscreen WebGL canvas, ink and sugar over it in 2D. */
import { createGlProp, createRng, sizeCanvas, type GlProp } from "../kit";
import { ink, LABELS, LINES, write } from "./hand";
import { A, CARD, FLAP, PAD, PAPER_FRAGMENT, PART } from "./paper.glsl";

export type SheetId = keyof typeof PART;
export interface Sheets {
  back: HTMLCanvasElement;
  pocket: HTMLCanvasElement;
  flapOut: HTMLCanvasElement;
  flapIn: HTMLCanvasElement;
  card: HTMLCanvasElement;
}
/** Each sheet's window in envelope heights: x, y, width, height. */
export const WINDOW: Record<SheetId, readonly [number, number, number, number]> = {
  back: [-PAD, -PAD, A + 2 * PAD, 1 + 2 * PAD],
  pocket: [-PAD, -PAD, A + 2 * PAD, 1 + 2 * PAD],
  flapOut: [-PAD, -PAD, A + 2 * PAD, FLAP + 2 * PAD],
  flapIn: [-PAD, -FLAP - PAD, A + 2 * PAD, FLAP + 2 * PAD],
  card: [-PAD, -PAD, CARD.w + 2 * PAD, CARD.h + 2 * PAD],
};
const INK = "22,32,60";

export interface Printer {
  /** Paints every sheet for an envelope `h` px tall, as soon as the shader has compiled; then `done(ok)`. A newer call replaces a waiting one. */
  all: (h: number, dpr: number, clue: () => { label: number; line: number }, done: (ok: boolean) => void) => void;
  label: (h: number, clue: number) => void;
  line: (h: number, clue: number) => void;
  dispose: () => void;
}
export function createPrinter(sheets: Sheets): Printer {
  const press = document.createElement("canvas");
  let gl: GlProp | null = null;
  const blank = new Map<SheetId, HTMLCanvasElement>();
  let ratio = 1;
  let waiting = 0;
  const paint = (id: SheetId, h: number, dpr: number): boolean => {
    const [x, y, w, tall] = WINDOW[id];
    const sized = sizeCanvas(sheets[id], w * h, tall * h, dpr);
    if (!sized) return false;
    press.width = sheets[id].width;
    press.height = sheets[id].height;
    if (!gl || gl.lost) return false;
    gl.draw({ uWin: [x, y, w, tall], uPart: PART[id] });
    const keep = blank.get(id) ?? document.createElement("canvas");
    keep.width = press.width;
    keep.height = press.height;
    keep.getContext("2d")?.drawImage(press, 0, 0);
    blank.set(id, keep);
    ratio = sized.size.dpr;
    return true;
  };
  /** A clean sheet, ready for ink in envelope px from the sheet's own corner. */
  const fresh = (id: SheetId, h: number): CanvasRenderingContext2D | null => {
    const ctx = sheets[id].getContext("2d");
    const from = blank.get(id);
    if (!ctx || !from) return null;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, sheets[id].width, sheets[id].height);
    ctx.drawImage(from, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, PAD * h * ratio, PAD * h * ratio);
    return ctx;
  };
  const label = (h: number, clue: number) => {
    const ctx = fresh("flapOut", h);
    if (!ctx) return;
    const w = write(LABELS[clue], 41 + clue, 0.1);
    const cap = Math.min(0.118 * h, (0.8 * h) / w.width);
    ink(ctx, w, (A * h - w.width * cap) / 2, 0.262 * h, cap, INK);
  };
  const line = (h: number, clue: number) => {
    const ctx = fresh("card", h);
    if (!ctx) return;
    const w = write(LINES[clue], 7 + clue);
    const cap = Math.min(0.118 * h, (CARD.w * 0.86 * h) / w.width);
    ctx.save();
    ctx.translate(CARD.w * h * 0.075, 0.24 * h);
    ctx.rotate(-0.012);
    ink(ctx, w, 0, 0, cap, INK, 0.074);
    ctx.restore();
  };
  return {
    all: (h, dpr, clue, done) => {
      window.clearTimeout(waiting);
      gl ??= createGlProp(press, PAPER_FRAGMENT);
      const print = () => {
        if (!gl || gl.lost) return done(false);
        if (!gl.ready) {
          waiting = window.setTimeout(print, 60);
          return;
        }
        for (const id of Object.keys(PART) as SheetId[]) {
          if (!paint(id, h, dpr)) return done(false);
          fresh(id, h);
        }
        const c = clue();
        label(h, c.label);
        line(h, c.line);
        done(true);
      };
      print();
    },
    label,
    line,
    dispose: () => {
      window.clearTimeout(waiting);
      gl?.dispose();
    },
  };
}

/** Powder lying along the top edge (`w` px long): a thin crooked heap, thicker at the low end where it slid. Baseline at `y`. */
export function paintEdgeSugar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const rng = createRng(2105);
  const wave = Array.from({ length: 14 }, () => rng());
  const height = (u: number) => {
    const k = u * 12;
    const i = Math.floor(k);
    const f = k - i;
    const n = wave[i] + (wave[i + 1] - wave[i]) * f * f * (3 - 2 * f);
    return h * (0.004 + 0.022 * n * n + 0.020 * Math.exp(-u * 8)) * Math.min(1, u * 30, (1 - u) * 14);
  };
  for (let i = 0; i < w * 26; i++) {
    const u = rng();
    const top = height(u);
    const v = rng() ** 0.7;
    const s = 0.35 + rng() * 0.55;
    ctx.fillStyle = `rgba(${196 + rng() * 34},${208 + rng() * 28},${222 + rng() * 22},${(0.3 + 0.5 * rng()).toFixed(2)})`;
    ctx.fillRect(x + u * w, y - top * v + rng() * 0.8, s, s);
  }
  // A dusting that caught on the paper just under the fold.
  for (let i = 0; i < w * 3.2; i++) {
    const s = 0.4 + rng() * 0.6;
    ctx.fillStyle = `rgba(240,246,252,${(0.12 + 0.5 * rng() ** 2).toFixed(2)})`;
    ctx.fillRect(x + rng() * w, y + rng() ** 3 * h * 0.5, s, s);
  }
}
/** What it stands on: its shadow, and powder blown into the corner under its foot, thinning out to the right. `x, y` = the corner it stands on. */
export function paintFoot(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const w = A * h;
  const pool = (cx: number, r: number, squash: number, a: number) => {
    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(1, squash);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(0,2,6,${a})`);
    g.addColorStop(0.5, `rgba(0,2,6,${a * 0.55})`);
    g.addColorStop(1, "rgba(0,2,6,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  };
  pool(x + w * 0.42, w * 0.66, 0.085, 0.6);
  pool(x + w * 0.08, w * 0.2, 0.11, 0.7);
  const rng = createRng(77);
  const clump = Array.from({ length: 26 }, () => rng());
  for (let i = 0; i < 2600; i++) {
    const u = -0.16 + 1.25 * rng() ** 1.35;
    const c = clump[Math.floor((u + 0.2) * 17)] ?? 0.5;
    const near = Math.exp(-Math.max(0, u) * 1.9) * Math.min(1, (u + 0.16) * 9);
    const v = (rng() + rng() - 1) * 0.034 * (0.5 + c);
    const s = 0.35 + rng() * 0.6;
    ctx.fillStyle = `rgba(196,210,228,${(0.62 * near * rng() * (0.25 + c)).toFixed(3)})`;
    ctx.fillRect(x + u * w, y + v * h + 0.012 * h, s * 1.4, s * 0.8);
  }
}
