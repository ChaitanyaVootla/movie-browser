/**
 * What is in the air because somebody threw it there: single grains that the air brakes, clods that fall and lie, and
 * billows of powder that open out.
 */
import type { Rng } from "../kit";

export const MAX_GRAINS = 1500;
/** x, y, vx, vy, size, strength, kind, seed: goes to the GPU as it is. */
export const GRAIN = 8;

export const GRAIN_KIND = { grain: 0, clod: 1, billow: 2 } as const;
type Kind = (typeof GRAIN_KIND)[keyof typeof GRAIN_KIND];

export interface Grains {
  data: Float32Array;
  /** Where each one lands (screen line), how far away that is, its age and how long it lasts. */
  floor: Float32Array;
  away: Float32Array;
  age: Float32Array;
  life: Float32Array;
  n: number;
}

export const createGrains = (): Grains => ({
  data: new Float32Array(MAX_GRAINS * GRAIN), floor: new Float32Array(MAX_GRAINS), away: new Float32Array(MAX_GRAINS), age: new Float32Array(MAX_GRAINS), life: new Float32Array(MAX_GRAINS), n: 0,
});

export interface Toss {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  strength: number;
  kind?: Kind;
  floor: number;
  away: number;
  life: number;
}

export function toss(g: Grains, rng: Rng, t: Toss): void {
  if (g.n >= MAX_GRAINS) return;
  const k = g.n++;
  g.data.set([t.x, t.y, t.vx, t.vy, t.size, t.strength, t.kind ?? 0, rng()], k * GRAIN);
  g.floor[k] = t.floor;
  g.away[k] = t.away;
  g.age[k] = 0;
  g.life[k] = t.life;
}

/** Moves everything on; `landed` gets each clod that comes down. */
export function stepGrains(g: Grains, dt: number, wind: number, landed: (x: number, away: number, size: number, vx: number) => void): void {
  const { data, floor, away, age, life } = g;
  for (let k = g.n - 1; k >= 0; k--) {
    const at = k * GRAIN;
    const clod = data[at + 6] === GRAIN_KIND.clod;
    const billow = data[at + 6] === GRAIN_KIND.billow;
    age[k] += dt;
    // Powder is so light that the air stops it and the wind takes it along; a clod only falls.
    const drag = 1 / (1 + dt * (clod ? 0.25 : billow ? 2.7 : 2.6 + 2 * data[at + 7]));
    const along = wind * (clod ? 0.1 : billow ? 0.42 : 0.55);
    const sink = clod ? 0 : billow ? 26 : 70;
    data[at + 2] = along + (data[at + 2] - along) * drag;
    data[at + 3] = (data[at + 3] - sink) * drag + sink + dt * (clod ? 1050 : billow ? 60 : 420);
    if (billow) data[at + 4] += (dt * 58) / (1 + age[k] * age[k] * 9);
    data[at] += data[at + 2] * dt;
    data[at + 1] += data[at + 3] * dt;
    const down = !billow && data[at + 1] >= floor[k] && data[at + 3] > 0;
    if (down && clod) landed(data[at], away[k], data[at + 4], data[at + 2]);
    const rest = life[k] - age[k];
    if (billow) data[at + 5] = Math.max(0, rest / life[k]);
    else if (rest < 0.35 && !clod) data[at + 5] *= Math.exp(-dt * 7);
    if (!down && rest > 0) continue;
    const z = --g.n;
    if (z !== k) {
      data.copyWithin(at, z * GRAIN, z * GRAIN + GRAIN);
      floor[k] = floor[z];
      away[k] = away[z];
      age[k] = age[z];
      life[k] = life[z];
    }
  }
}
