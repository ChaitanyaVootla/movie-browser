/** Rain on and round the box: the streak, the small crown it makes, and the wet floor it stands on. */
import { createRng } from "../kit";

export interface Fleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}
export function addCrown(flecks: Fleck[], rng: () => number, x: number, y: number, px: number): void {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.14 + 0.72 * rng());
    const v = px * (34 + 60 * rng());
    flecks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: px * (0.42 + 0.5 * rng()), age: 0, life: 0.2 + rng() * 0.16 });
  }
}
export function stepFlecks(flecks: Fleck[], dt: number): void {
  for (let i = flecks.length - 1; i >= 0; i--) {
    const f = flecks[i];
    f.age += dt;
    f.vy += 720 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.age >= f.life) flecks.splice(i, 1);
  }
}
export function paintFlecks(ctx: CanvasRenderingContext2D, flecks: readonly Fleck[]): void {
  ctx.fillStyle = "rgb(214,206,190)";
  for (const f of flecks) {
    ctx.globalAlpha = 0.6 * (1 - f.age / f.life);
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
/** Wet concrete under it: grit in the amber light, a film of water that smears the lit wall downwards. `w` = the box's width; cx, floor = where its middle stands, canvas px. */
export function paintFloor(ctx: CanvasRenderingContext2D, cx: number, floor: number, w: number): void {
  const rng = createRng(807);
  const pool = (x: number, y: number, rx: number, ry: number, rgb: string, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  };
  pool(cx - w * 0.12, floor + w * 0.02, w * 0.98, w * 0.21, "150,96,48", 0.2);
  // Grit: finer and dimmer away from the box.
  for (let i = 0; i < 2600; i++) {
    const u = (rng() + rng() - 1) * 0.95;
    const v = (rng() + rng() - 1) * 0.2;
    const fall = Math.max(0, 1 - Math.hypot(u / 0.95, v / 0.2));
    const lit = rng();
    ctx.fillStyle = lit > 0.45 ? `rgba(214,160,102,${(0.34 * fall * lit * rng()).toFixed(3)})` : `rgba(0,0,0,${(0.6 * fall * rng()).toFixed(3)})`;
    ctx.fillRect(cx + u * w - w * 0.1, floor + v * w, 0.5 + rng() * 1.1, 0.4 + rng() * 0.5);
  }
  // Water standing in the low places: smooth, darker, with a warm lip.
  for (const [u, v, r] of [[-0.42, 0.075, 0.2], [0.16, 0.12, 0.26], [0.5, 0.03, 0.13]]) {
    pool(cx + u * w, floor + v * w, w * r, w * r * 0.16, "6,10,10", 0.75);
    pool(cx + (u - r * 0.35) * w, floor + (v + 0.004) * w, w * r * 0.6, w * r * 0.05, "232,164,92", 0.13);
  }
}
