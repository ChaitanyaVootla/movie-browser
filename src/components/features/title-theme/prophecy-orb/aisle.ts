/** The other prophecies: further along the shelf, out of focus, painted once. Shares of the prop's height, from its foot's middle. */
interface Far {
  x: number;
  /** Where it stands on the board. */
  foot: number;
  r: number;
  light: number;
  a: number;
}
const ROW: readonly Far[] = [
  { x: 1.36, foot: -0.155, r: 0.095, light: 0.35, a: 0.34 },
  { x: 1.17, foot: -0.132, r: 0.112, light: 1, a: 0.62 },
  { x: 0.95, foot: -0.105, r: 0.132, light: 0.45, a: 0.78 },
  { x: 0.68, foot: -0.075, r: 0.17, light: 0.85, a: 0.92 },
];
/** The painting's box in shares of the prop's height: from the foot's middle to RIGHT, UP above it and DOWN below. */
export const AISLE = { left: 0, right: 2.1, up: 0.75, down: 0.1 };

const blob = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, stops: readonly [number, string][]) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  for (const [at, c] of stops) g.addColorStop(at, c);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
};
/** `h` = the prop's height in px; "light" paints just their glow (to answer when the near one wakes). */
export function paintAisle(ctx: CanvasRenderingContext2D, h: number, rng: () => number, only: "all" | "light"): void {
  ctx.save();
  ctx.translate(AISLE.left * h, AISLE.up * h);
  for (const f of ROW) {
    const [x, foot, r] = [f.x * h, f.foot * h, f.r * h];
    const y = foot - r * 1.62;
    ctx.globalAlpha = f.a;
    if (only === "all") {
      blob(ctx, x + r * 0.15, foot + r * 0.02, r * 1.15, r * 0.2, [[0, "rgba(0,4,6,0.8)"], [0.5, "rgba(0,4,6,0.5)"], [1, "rgba(0,4,6,0)"]]);
      // The stand: soft slices of an aged brass foot, waist and cup, lit from the left.
      for (let i = 0; i < 26; i++) {
        const k = i / 25;
        const w = r * (0.66 - 0.5 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) + 0.72 * Math.max(0, k - 0.5) ** 1.4);
        const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
        g.addColorStop(0, "rgba(22,18,12,0)");
        g.addColorStop(0.2, "rgba(58,46,27,0.5)");
        g.addColorStop(0.38, "rgba(112,90,54,0.55)");
        g.addColorStop(0.6, "rgba(30,24,15,0.55)");
        g.addColorStop(1, "rgba(14,14,12,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - w, foot - k * r * 0.86 - r * 0.05, w * 2, r * 0.075);
      }
      blob(ctx, x, y, r * 1.06, r * 1.06, [[0, "rgba(6,20,30,0.94)"], [0.78, "rgba(5,16,24,0.92)"], [0.9, "rgba(18,44,58,0.86)"], [0.95, "rgba(46,84,98,0.5)"], [1, "rgba(20,40,50,0)"]]);
    }
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 22; i++) {
      const a = rng() * 6.28;
      const d = Math.sqrt(rng()) * r * 0.5;
      const s = r * (0.16 + rng() * 0.36);
      blob(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * (0.4 + rng() * 0.6), [[0, `rgba(138,186,212,${0.16 * f.light})`], [1, "rgba(60,120,170,0)"]]);
    }
    blob(ctx, x, y, r * 2, r * 2, [[0, `rgba(84,144,178,${0.2 * f.light})`], [1, "rgba(60,120,170,0)"]]);
    blob(ctx, x, foot, r * 1.7, r * 0.42, [[0, `rgba(92,150,182,${0.22 * f.light})`], [1, "rgba(60,120,170,0)"]]);
    ctx.globalCompositeOperation = "source-over";
    if (only === "all") {
      blob(ctx, x, y - r * 0.82, r * 0.66, r * 0.26, [[0, "rgba(128,140,138,0.34)"], [1, "rgba(120,130,130,0)"]]);
      blob(ctx, x - r * 0.42, y - r * 0.46, r * 0.2, r * 0.26, [[0, "rgba(190,214,216,0.36)"], [1, "rgba(150,176,180,0)"]]);
    }
  }
  ctx.restore();
}
