/** The light in the air: a beam painted once (turned by CSS), and the dust that only shows inside it. */
import { createRng, type Point } from "../kit";
import { inBeam } from "./motion";

/** Beam sprite: `w` = its full length. The lens is at the left edge, half way down. Per pixel, with a grain that hides the 8-bit steps. */
export function paintBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const [cw, ch] = [ctx.canvas.width, ctx.canvas.height];
  if (cw < 1 || ch < 1) return;
  const rng = createRng(1998);
  const image = ctx.createImageData(cw, ch);
  // The lens steps leave a few broad, soft streaks that fan out with the light.
  const streak = Array.from({ length: 5 }, () => ({ f: 3 + rng() * 11, p: rng() * 6.28 }));
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const u = i / cw;
      const half = 0.1 + 0.36 * u;
      const k = ((j + 0.5) / ch - 0.5) / half;
      if (Math.abs(k) >= 1) continue;
      const side = (1 - k * k) ** 1.7;
      let s = 0;
      for (const { f, p } of streak) s += Math.sin(k * f + p);
      const along = (1 - u) ** 1.5 * (0.32 + 0.68 * Math.exp(-u * 3.2));
      const a = 205 * side * along * (1 + 0.07 * s) + rng() - 0.5;
      const at = (j * cw + i) * 4;
      image.data[at] = 255;
      image.data[at + 1] = 220 - 14 * u;
      image.data[at + 2] = 168 - 22 * u;
      image.data[at + 3] = Math.max(0, a);
    }
  }
  ctx.clearRect(0, 0, w, h);
  ctx.putImageData(image, 0, 0);
}
/** The bloom on the glass: wide, faint, warm. */
export function paintFlare(ctx: CanvasRenderingContext2D, side: number): void {
  const c = side / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, "rgba(255,240,214,0.85)");
  g.addColorStop(0.1, "rgba(255,220,166,0.42)");
  g.addColorStop(0.32, "rgba(255,186,112,0.12)");
  g.addColorStop(1, "rgba(255,160,80,0)");
  ctx.clearRect(0, 0, side, side);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, side, side);
}
export interface Mote {
  /** Shares of the dust box. */
  u: number;
  v: number;
  r: number;
  /** Drift, shares per second, and its own slow turning (it glints). */
  du: number;
  dv: number;
  phase: number;
}
export function createMotes(rng: () => number, n: number): Mote[] {
  return Array.from({ length: n }, () => ({ u: rng(), v: rng(), r: 0.45 + rng() ** 3 * 1.5, du: (rng() - 0.6) * 0.014, dv: (rng() - 0.35) * 0.012, phase: rng() * 6.28 }));
}
export function paintMotes(ctx: CanvasRenderingContext2D, motes: Mote[], w: number, h: number, dt: number, clock: number, lens: Point, angle: number, reach: number, power: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgb(255,232,196)";
  for (const m of motes) {
    m.u = (m.u + m.du * dt + 1) % 1;
    m.v = (m.v + m.dv * dt + 1) % 1;
    const p = { x: m.u * w, y: m.v * h };
    const a = inBeam(p, lens, angle, reach) * power * (0.55 + 0.45 * Math.sin(clock * 1.7 + m.phase));
    if (a < 0.02) continue;
    ctx.globalAlpha = Math.min(1, a);
    ctx.beginPath();
    ctx.arc(p.x, p.y, m.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
