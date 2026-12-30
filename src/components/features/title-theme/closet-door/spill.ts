/** The light that falls out of the room: a wedge on the floor painted once, and the dust that rides in it. */
import { createRng } from "../kit";

/** The wedge: the sill is its right end at the top; it runs left and toward us, softer the further it gets. Per pixel, dithered. */
export function paintSpill(ctx: CanvasRenderingContext2D): void {
  const { width: w, height: h } = ctx.canvas;
  if (w < 1 || h < 1) return;
  const rng = createRng(585);
  const image = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h;
    // Edges of the wedge at this depth: the near jamb and the edge of the open leaf.
    const l = 0.6 - 0.6 * v;
    const r = 0.98 - 0.36 * v;
    const soft = 0.012 + 0.15 * v;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const a = Math.min(1, Math.max(0, (u - l) / soft)) * Math.min(1, Math.max(0, (r - u) / soft));
      if (a <= 0) continue;
      const k = a * a * (3 - 2 * a) * (1 - v) ** 1.35 * Math.min(1, v / 0.03);
      const at = (j * w + i) * 4;
      image.data[at] = 255;
      image.data[at + 1] = 178 - 26 * v;
      image.data[at + 2] = 96 - 30 * v;
      image.data[at + 3] = Math.max(0, 176 * k + rng() - 0.5);
    }
  }
  ctx.putImageData(image, 0, 0);
}
export interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  phase: number;
}
/** `n` specks from a line `w` wide; `push` px/s outward (a slam blows them, an opening lets them drift). */
export function puff(specks: Speck[], rng: () => number, x: number, y: number, w: number, h: number, n: number, push: number): void {
  for (let i = 0; i < n && specks.length < 170; i++) {
    specks.push({
      x: x + (rng() - 0.5) * w,
      y: y - rng() ** 1.6 * h,
      vx: (rng() - 0.72) * push,
      vy: -rng() * push * 0.28,
      r: 0.45 + rng() ** 3 * 1.4,
      age: 0,
      life: 1.6 + rng() * 2.6,
      phase: rng() * 6.28,
    });
  }
}
export function stepSpecks(specks: Speck[], dt: number, floor: number): void {
  for (let i = specks.length - 1; i >= 0; i--) {
    const s = specks[i];
    s.age += dt;
    if (s.age >= s.life) {
      specks.splice(i, 1);
      continue;
    }
    const drag = Math.exp(-dt * 2.1);
    s.vx = s.vx * drag - 3 * dt;
    s.vy = s.vy * drag + 5 * dt;
    s.x += (s.vx + Math.sin(s.age * 2.2 + s.phase) * 5) * dt;
    s.y = Math.min(floor, s.y + (s.vy + Math.cos(s.age * 1.7 + s.phase) * 4) * dt);
  }
}
export function paintSpecks(ctx: CanvasRenderingContext2D, specks: Speck[], light: number): void {
  ctx.fillStyle = "rgb(255,214,158)";
  for (const s of specks) {
    const k = s.age / s.life;
    ctx.globalAlpha = Math.min(1, s.age * 5) * (1 - k) * (0.28 + 0.6 * light) * (0.6 + 0.4 * Math.sin(s.age * 5 + s.phase));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
