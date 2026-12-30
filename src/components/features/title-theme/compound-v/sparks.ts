/** Molten bits thrown off the ground where the beams touch it. */
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}
const HEAT = ["rgb(255,244,214)", "rgb(255,176,84)", "rgb(236,74,28)", "rgb(120,20,10)"];

export function spit(sparks: Spark[], x: number, y: number, rng: () => number, unit: number): void {
  if (sparks.length > 70) return;
  const a = -Math.PI / 2 + (rng() - 0.5) * 2.5;
  const s = unit * (0.6 + 2.2 * rng() * rng());
  sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: 0.25 + 0.55 * rng() });
}
/** Returns true while any glows. */
export function stepSparks(sparks: Spark[], dt: number, unit: number, floor: number): boolean {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    if (s.age > s.life) {
      sparks.splice(i, 1);
      continue;
    }
    s.vy += unit * 6.2 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y > floor && s.vy > 0) {
      s.y = floor;
      s.vy *= -0.32;
      s.vx *= 0.6;
    }
  }
  return sparks.length > 0;
}
export function paintSparks(c: CanvasRenderingContext2D, sparks: readonly Spark[], ox: number, oy: number): void {
  c.lineCap = "round";
  for (let k = 0; k < HEAT.length; k++) {
    c.strokeStyle = HEAT[k];
    c.lineWidth = 1.7 - k * 0.3;
    c.beginPath();
    for (const s of sparks) {
      if (Math.min(HEAT.length - 1, Math.floor((s.age / s.life) * HEAT.length)) !== k) continue;
      c.moveTo(s.x - ox, s.y - oy);
      c.lineTo(s.x - s.vx * 0.022 - ox, s.y - s.vy * 0.022 - oy);
    }
    c.stroke();
  }
}
