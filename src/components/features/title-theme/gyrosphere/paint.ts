/** The strip of wet jungle grass it rolls on, the shadow under it, and the water a hit throws off it. */
import { createRng } from "../kit";

/** Blades along [0, w], rooted at `y`. `front`: the few that stand before the ball. Both ends fade into the dark. */
export function paintGrass(ctx: CanvasRenderingContext2D, w: number, y: number, r: number, front: boolean): void {
  const rng = createRng(front ? 31 : 7);
  if (!front) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, "rgba(30,48,48,0.55)");
    g.addColorStop(0.6, "rgba(18,32,34,0.32)");
    g.addColorStop(1, "rgba(8,16,20,0)");
    ctx.save();
    ctx.translate(w / 2, y + r * 0.02);
    ctx.scale(1, (r * 0.15) / (w / 2));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  const count = Math.round((w / r) * (front ? 70 : 210));
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const u = rng();
    const fade = Math.min(1, Math.min(u, 1 - u) * 5);
    const clump = 0.55 + 0.45 * Math.sin(u * 31 + 1) * Math.sin(u * 13);
    const near = rng();
    const h = r * (0.018 + 0.07 * rng() ** 2 * clump) * (front ? 1 : 0.7 + 0.5 * near);
    const x = u * w;
    const root = y + (front ? r * (0.02 + 0.1 * near) : r * (0.13 * near - 0.05));
    const lean = (rng() - 0.42) * h * 1.3;
    const wet = rng() < 0.07;
    const [cr, cg, cb] = wet ? [128, 158, 160] : [10 + 16 * rng(), 22 + 20 * rng(), 22 + 16 * rng()];
    ctx.strokeStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${((wet ? 0.22 : 0.8) * fade).toFixed(2)})`;
    ctx.lineWidth = (0.5 + 0.8 * rng()) * (r / 80);
    ctx.beginPath();
    ctx.moveTo(x, root);
    ctx.quadraticCurveTo(x + lean * 0.25, root - h * 0.75, x + lean, root - h * (0.7 + 0.3 * rng()));
    ctx.stroke();
  }
}

/** The dark under the ball, and the cabin lamp's faint pool through the glass. */
export function paintShadow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const spot = (cx: number, rx: number, ry: number, rgb: string, a: number) => {
    ctx.save();
    ctx.translate(cx, h / 2);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.4, `rgba(${rgb},${a * 0.6})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, 7);
    ctx.fill();
    ctx.restore();
  };
  spot(w * 0.5, w * 0.5, h * 0.46, "150,128,92", 0.2);
  spot(w * 0.46, w * 0.3, h * 0.3, "0,4,6", 0.9);
}

export interface Splash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}
/** Rain knocked off the glass at the hit, thrown the way it was hit, in px. */
export function createSplash(x: number, y: number, dir: number, r: number, rng: () => number): Splash[] {
  return Array.from({ length: 90 }, () => {
    const a = (rng() - 0.5) * 2.7;
    const s = r * (1.4 + 5.5 * rng() ** 1.6);
    return { x: x + (rng() - 0.5) * r * 0.5, y: y + (rng() - 0.5) * r * 0.5, vx: -dir * Math.cos(a) * s * 0.75, vy: Math.sin(a) * s - r * 1.6, r: r * (0.003 + 0.008 * rng() ** 3), life: 0.45 + 0.6 * rng() };
  });
}
export function paintSplash(ctx: CanvasRenderingContext2D, drops: readonly Splash[], t: number, g: number, floor: number): void {
  ctx.lineCap = "round";
  for (const d of drops) {
    if (t > d.life) continue;
    const x = d.x + d.vx * t;
    const y = d.y + d.vy * t + 0.5 * g * t * t;
    if (y > floor) continue;
    ctx.strokeStyle = `rgba(200,226,232,${((0.25 + d.r * 0.5) * (1 - t / d.life)).toFixed(2)})`;
    ctx.lineWidth = d.r * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - d.vx * 0.007, y - (d.vy + g * t) * 0.007);
    ctx.stroke();
  }
}
