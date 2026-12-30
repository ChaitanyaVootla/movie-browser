/** Dust that is knocked off the mouldings: it falls slowly, in a thinning veil, and only shows in the lamp's light. Pure. */
import { between, type Rng } from "../kit";

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Final speed of fall, px/s: fine dust hardly falls at all. */
  fall: number;
  age: number;
  life: number;
  size: number;
  /** How much light it gives back. */
  bright: number;
  sway: number;
}
export const MOST_MOTES = 220;

/** `k` = size of things on this page (1 = a lamp of 45 px). */
export function shed(motes: Mote[], rng: Rng, x: number, y: number, amount: number, k: number): void {
  const n = Math.round(80 * amount);
  for (let i = 0; i < n && motes.length < MOST_MOTES; i++) {
    const fine = rng();
    const wide = (rng() + rng() - 1) * 34 * k;
    motes.push({
      x: x + wide, y: y + between(rng, -10, 14) * k,
      vx: wide * 0.5 + between(rng, -9, 9) * k, vy: between(rng, -6, 26) * k,
      fall: (12 + 78 * fine * fine) * k, age: -between(rng, 0, 0.22), life: between(rng, 1.3, 3.1),
      size: (0.6 + 1.3 * fine * fine) * Math.max(0.8, k), bright: 1, sway: rng() * 6.3,
    });
  }
  // What is too fine to be seen one by one hangs there as a veil.
  for (let i = 0; i < 9 * amount && motes.length < MOST_MOTES; i++) {
    const wide = (rng() + rng() - 1) * 26 * k;
    motes.push({ x: x + wide, y: y + between(rng, -8, 8) * k, vx: wide * 0.8, vy: between(rng, 0, 16) * k, fall: between(rng, 9, 20) * k, age: -rng() * 0.12, life: between(rng, 1.4, 2.8), size: between(rng, 9, 19) * k, bright: 0.05, sway: rng() * 6.3 });
  }
}

/** Dust runs down in one line from a groove for a moment. */
export function trickle(motes: Mote[], rng: Rng, x: number, y: number, k: number): void {
  for (let i = 0; i < 26 && motes.length < MOST_MOTES; i++) {
    motes.push({ x: x + between(rng, -1.6, 1.6) * k, y, vx: 0, vy: 8 * k, fall: between(rng, 46, 120) * k, age: -i * 0.028 - rng() * 0.05, life: between(rng, 0.9, 2), size: between(rng, 0.6, 1.3) * Math.max(0.8, k), bright: 1, sway: rng() * 6.3 });
  }
}

export function stepDust(motes: Mote[], dt: number): Mote[] {
  for (const m of motes) {
    m.age += dt;
    if (m.age < 0) continue;
    const drag = Math.min(1, dt * 3.4);
    m.vx += (Math.sin(m.age * 1.9 + m.sway) * 5 - m.vx) * drag;
    m.vy += (m.fall - m.vy) * drag;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
  }
  return motes.filter((m) => m.age < m.life);
}
