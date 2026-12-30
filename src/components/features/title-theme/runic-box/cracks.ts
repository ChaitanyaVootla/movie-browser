/** The sky coming apart: straight broken lines that fork and leave slivers open. Pure generator, incremental drawing. */
import { between, type Rng } from "../kit";

export interface Crack {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Half width at both ends, px. */
  w0: number;
  w1: number;
  /** When it opens, 0..1. */
  from: number;
  to: number;
}
/** From (x, y) to the right through a field `w` by `h`; every line stays above `h`. */
export function growCracks(rng: Rng, x: number, y: number, w: number, h: number, scale: number): Crack[] {
  const out: Crack[] = [];
  const walk = (x0: number, y0: number, angle: number, width: number, at: number, depth: number) => {
    let [px, py, a, wide, t] = [x0, y0, angle, width, at];
    const steps = depth === 0 ? 26 : Math.round(between(rng, 2, 5 - depth));
    for (let i = 0; i < steps && t < 1; i++) {
      const len = scale * between(rng, 26, 88) * (depth ? 0.62 : 1);
      // Leans back towards the middle of the sky, in sharp corners.
      const home = depth === 0 ? Math.max(-0.9, Math.min(0.9, (h * 0.42 - py) / (h * 0.45))) * 0.7 : 0;
      a = depth ? angle + between(rng, -0.42, 0.42) : home * 0.8 + between(rng, -0.75, 0.75);
      const nx = px + Math.cos(a) * len;
      const ny = py + Math.sin(a) * len;
      if (ny > h || ny < -12 || nx > w + 20 || nx < 0) break;
      const next = depth === 0 ? (nx - x) / Math.max(1, w - x) : t + 0.055;
      const w1 = depth === 0 ? width * (1 - 0.7 * Math.min(1, next)) * (rng() < 0.4 ? between(rng, 0.25, 0.5) : between(rng, 0.8, 1.5)) : i >= steps - 1 ? 0 : wide * 0.6;
      // Torn, not ruled: every line is a few short splinters with their own width.
      const [t0, t1] = [Math.max(0, t), Math.max(t + 0.02, next)];
      const bits = Math.max(2, Math.round(len / (11 * scale)));
      let [bx, by, bw] = [px, py, wide];
      for (let b = 1; b <= bits; b++) {
        const k = b / bits;
        const off = b === bits ? 0 : between(rng, -0.075, 0.075) * len;
        const [ex, ey] = [px + (nx - px) * k - Math.sin(a) * off, Math.min(h, py + (ny - py) * k + Math.cos(a) * off)];
        const ew = b === bits ? w1 : (wide + (w1 - wide) * k) * between(rng, 0.25, 1.45);
        out.push({ x0: bx, y0: by, x1: ex, y1: ey, w0: bw, w1: ew, from: t0 + ((t1 - t0) * (b - 1)) / bits, to: t0 + (t1 - t0) * k });
        [bx, by, bw] = [ex, ey, ew];
      }
      if (depth < 2 && rng() < (depth ? 0.3 : 0.85)) walk(nx, ny, a + (rng() < 0.5 ? -1 : 1) * between(rng, 0.55, 1.35), Math.max(w1, width * 0.4) * 0.6, Math.max(t + 0.02, next), depth + 1);
      [px, py, wide, t] = [nx, ny, w1, Math.max(t + 0.02, next)];
    }
  };
  walk(x, y, -0.55, 6.4 * scale, 0, 0);
  walk(x, y, -1.25, 3.4 * scale, 0.04, 1);
  walk(x, y, -2.1, 2.6 * scale, 0.06, 1);
  return out;
}
/** Draws what opened between `a` and `b`. Glow first, then the split, white hot in the middle. */
export function drawCracks(ctx: CanvasRenderingContext2D, cracks: readonly Crack[], a: number, b: number): void {
  for (const [grow, style] of [[8, "rgba(112,40,255,0.05)"], [4.6, "rgba(126,48,255,0.1)"], [2.2, "rgba(140,60,255,0.26)"], [1, "rgba(160,84,255,0.9)"], [0.36, "rgba(250,236,255,1)"]] as const) {
    ctx.fillStyle = style;
    for (const c of cracks) {
      const k0 = Math.max(0, (a - c.from) / (c.to - c.from));
      const k1 = Math.min(1, (b - c.from) / (c.to - c.from));
      if (k1 <= k0 || k0 >= 1) continue;
      const [dx, dy] = [c.x1 - c.x0, c.y1 - c.y0];
      const l = Math.hypot(dx, dy) || 1;
      const [nx, ny] = [-dy / l, dx / l];
      const wide = (k: number) => (c.w0 + (c.w1 - c.w0) * k) * grow;
      const [w0, w1] = [wide(k0), wide(k1)];
      const [x0, y0, x1, y1] = [c.x0 + dx * k0, c.y0 + dy * k0, c.x0 + dx * k1, c.y0 + dy * k1];
      ctx.beginPath();
      ctx.moveTo(x0 + nx * w0 * 0.5, y0 + ny * w0 * 0.5);
      ctx.lineTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
      ctx.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
      ctx.lineTo(x0 - nx * w0 * 0.5, y0 - ny * w0 * 0.5);
      ctx.fill();
    }
  }
}
