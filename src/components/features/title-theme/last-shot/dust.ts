/**
 * Dust, smoke and flashes as particles: place, size, turn and wear on the CPU, their look in the
 * shaders. All in picture pixels and seconds; pure but for the random source passed in.
 */
import { BANDS, type Building } from "./buildings";
import { chargedFloors, fallTime, falling, scaleOf, sunk, topOf } from "./collapse";

export const MAX_PUFFS = 600;
/** Floats per puff in the vertex buffer. */
export const STRIDE = 16;

export type Rng = () => number;

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The eddy it rides now (px/s). */
  ex: number;
  ey: number;
  /** Half width now and at first, growth in px/s (fades with age), height / width. */
  r: number;
  r0: number;
  grow: number;
  tall: number;
  /** Turn in the picture plane, and over the top toward or away from us (rad, rad/s). */
  turn: number;
  spin: number;
  over: number;
  roll: number;
  seed: number;
  age: number;
  life: number;
  /** Peak cover 0..1, how much air slows it (1/s), lift (px/s2, up). */
  body: number;
  drag: number;
  lift: number;
  shade: number;
  /** Firelight on smoke as it leaves. */
  warm: number;
  /** How worn it is at first and at the end. */
  wear: readonly [number, number];
  /** Where its street lies (y) and how much sooner it goes the higher it hangs above it. */
  foot: number;
  /** 0 billows, 1 a thin veil, JET a streak shot out of a wall: it stays fixed there and `turn` is its way out. */
  thin: number;
  /** Painter's order, far to near: smoke below 0, dust up to 5, flashes above. */
  z: number;
  /** 0 behind the low roof, 1 in front of it. */
  near: 0 | 1;
  /** 0 dust, 1 smoke, 2 a flash of light. */
  kind: 0 | 1 | 2;
}

export const JET = 2;
/** Everything drifts this way (px/s2), the higher the more. */
const WIND = 26;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step01 = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function puff(rng: Rng, p: Partial<Puff>): Puff {
  const r = p.r ?? 30;
  return { x: 0, y: 0, vx: 0, vy: 0, ex: 0, ey: 0, r, r0: r, grow: 20, tall: 1, turn: rng() * 6.283, spin: (rng() - 0.5) * 0.7, over: rng() * 6.283, roll: 0, seed: rng(), age: 0, life: 4, body: 0.9, drag: 1, lift: 0, shade: mix(0.88, 1.1, rng()), warm: 0, wear: [0.04, 0.8], foot: 0, thin: 0, z: 0, near: 0, kind: 0, ...p };
}

let odd = 0;
export function stepPuffs(list: Puff[], dt: number, t: number): void {
  let n = 0;
  odd ^= 1;
  for (const p of list) {
    const high = p.foot > 0 ? Math.min(1, Math.max(0, (p.foot - p.y - 30) / 300)) : 0;
    // A cloud goes from the top down.
    p.age += dt * (1 + 1.7 * high * step01(0.2, 0.55, p.age / p.life));
    if (p.age >= p.life) continue;
    const slow = 1 / (1 + p.drag * dt);
    const drift = p.kind !== 2 && p.thin !== JET;
    p.vx = p.vx * slow + WIND * high * dt;
    p.vy = p.vy * slow - p.lift * dt;
    // Large slow eddies, so neighbours curl together instead of jittering. They change so slowly that half of them a step will do.
    if (drift && (n + odd) % 2 === 0) {
      p.ex = 14 * Math.sin(p.y * 0.013 + t * 0.7 + p.seed * 2);
      p.ey = 8.4 * Math.cos(p.x * 0.011 + t * 0.6 + p.seed * 2);
    }
    p.x += (p.vx + p.ex) * dt;
    p.y += (p.vy + p.ey) * dt;
    const tired = p.age / p.life;
    const more = p.grow * dt * (1 - 0.75 * tired);
    p.r += more;
    if (p.thin === JET) p.x += Math.cos(p.turn) * more;
    p.turn += p.spin * dt * (1 - 0.6 * tired);
    p.over += p.roll * dt * (1 - 0.6 * tired);
    list[n++] = p;
  }
  list.length = n;
}

/** How much a puff covers at this age: dust appears at once and frays out slowly, smoke does both slowly. */
function cover(p: Puff, a: number): number {
  if (p.kind === 2) return p.body * Math.min(1, p.age / 0.03) * (1 - a) * (1 - a);
  if (p.kind === 1) return p.body * step01(0, 0.22, a) * (1 - step01(0.45, 1, a));
  return p.body * Math.min(1, p.age / (p.thin === JET ? 0.03 : 0.16)) * (1 - step01(p.thin === JET ? 0.3 : 0.6, 1, a));
}

const farFirst = (p: Puff, q: Puff) => p.z - q.z;

/** Writes the draw list far to near: smoke, dust, flashes. Returns the three counts. The list stays sorted, so the next time is cheap. */
export function writePuffs(list: Puff[], out: Float32Array, heatAt: (x: number, y: number) => number): [number, number, number] {
  let n = 0;
  const counts: [number, number, number] = [0, 0, 0];
  list.sort(farFirst);
  for (const p of list) {
    const { kind } = p;
    const a = p.age / p.life;
    const shown = cover(p, a);
    if (shown < 0.004 || n >= MAX_PUFFS) continue;
    // Only what has just been blown out still catches the blast.
    const heat = kind === 2 ? 1 : kind === 1 ? p.warm * (1 - a) * (1 - a) : p.age < 0.6 ? heatAt(p.x, p.y) * (1 - step01(0.1, 0.6, p.age)) : 0;
    const grain = 0.4 * Math.sqrt(p.r / p.r0);
    const o = n++ * STRIDE;
    out[o] = p.x;
    out[o + 1] = p.y;
    out[o + 2] = p.r;
    out[o + 3] = p.r * p.tall;
    out[o + 4] = p.turn;
    out[o + 5] = p.seed;
    out[o + 6] = shown;
    out[o + 7] = p.wear[0] + (p.wear[1] - p.wear[0]) * (kind === 0 ? a * (0.68 + 0.32 * a) : a);
    out[o + 8] = heat;
    out[o + 9] = p.shade;
    out[o + 10] = p.near;
    out[o + 11] = kind;
    out[o + 12] = p.over;
    out[o + 13] = grain;
    out[o + 14] = grain * 3.3;
    out[o + 15] = p.thin;
    counts[kind === 1 ? 0 : kind === 0 ? 1 : 2]++;
  }
  return counts;
}

/** Smoke that keeps leaving a burning floor. `rate` puffs a second for a full-size band. */
export function smokeFrom(rng: Rng, list: Puff[], band: number, dt: number, rate: number): void {
  const b = BANDS[band];
  const wide = b.line[2] - b.line[0];
  if (rng() > dt * rate * b.heat * (wide / 340 + 0.25)) return;
  const u = rng();
  list.push(
    puff(rng, {
      x: mix(b.line[0] + 8, b.line[2] - 8, u),
      y: mix(b.line[1], b.line[3], u) - b.height * mix(0.7, 1.1, rng()),
      vx: mix(4, 26, rng()),
      vy: -mix(34, 66, rng()),
      r: mix(24, 38, rng()),
      grow: mix(20, 34, rng()),
      tall: 1.3,
      turn: mix(-0.4, 0.4, rng()),
      life: mix(2.6, 4.4, rng()),
      body: mix(0.4, 0.68, rng()),
      drag: 0.25,
      roll: -0.6,
      thin: 1,
      shade: mix(0.3, 0.5, rng()),
      warm: 0.36 * b.heat,
      wear: [0.12, 0.62],
      z: -1,
      kind: 1,
    })
  );
}

/** Dust a falling building makes in one step. `fired` = when each charged floor went off (s after the hit). */
export function dustFrom(rng: Rng, list: Puff[], b: Building, t: number, dt: number, fired: readonly number[]): void {
  const [q0, q1] = [b.faces[0].quad, b.faces[b.faces.length - 1].quad];
  const [x0, x1] = [q0[3][0], q1[2][0]];
  const m = Math.min(1, b.mass);
  const size = scaleOf(b);
  const foot = b.ground;
  const often = (rate: number) => {
    let n = Math.floor(rate * dt);
    if (rng() < rate * dt - n) n++;
    return n;
  };
  const { speed } = falling(b, t);
  const roof = topOf(b) + sunk(b, topOf(b), t, fired);

  // Each floor that goes shoots air and dust out past both sides: thin, fast, gone in a third of a second.
  chargedFloors(b).forEach((floor, i) => {
    const s = t - fired[i] - 0.03;
    const y = floor + sunk(b, floor, t, fired);
    if (s < 0 || s > 0.13 || y > foot - 20) return;
    for (let k = often(120 * (0.4 + 0.6 * m)); k > 0; k--) {
      const left = rng() < 0.5;
      const r = mix(6, 12, rng()) * size;
      const push = mix(120, 420, rng()) * size;
      const wall = left ? mix(q0[3][0], q0[0][0], (foot - floor) / (foot - q0[0][1])) : mix(q1[2][0], q1[1][0], (foot - floor) / (foot - q1[1][1]));
      list.push(puff(rng, { x: wall + (left ? -1 : 1) * (r - 5 * size), y: y + mix(-7, 5, rng()) * size, vy: speed * 0.6 + mix(-6, 22, rng()), r, grow: push, tall: mix(0.34, 0.56, rng()), turn: left ? Math.PI : 0, spin: 0, over: 0, thin: JET, life: mix(0.24, 0.36, rng()), body: mix(0.65, 1, rng()), wear: [0, 1], drag: 1, z: 0.1 }));
    }
  });
  if (speed <= 0 && t < b.at) return;
  const land = fallTime(b);

  // First the street: a low, fast front running out behind the roofs on both sides.
  if (speed > 0) {
    for (let k = often(mix(118, 58, step01(0.25, 0.8, t - b.at)) * m * (1 - step01(land - 0.5, land, t))); k > 0; k--) {
      const side = rng() < 0.5 ? -1 : 1;
      const u = rng();
      const fast = rng();
      const r = mix(24, 52, rng() * rng()) * size;
      list.push(puff(rng, { x: (side < 0 ? x0 : x1) - side * mix(-6, 110, u) * size, y: foot + mix(-8, 26, rng()) * size, vx: side * mix(160, 1300, fast) * size, vy: -mix(8, 90, rng() * rng()) * size, r, grow: mix(26, 62, rng()) * size, tall: mix(0.62, 0.85, rng()), spin: side * mix(0.8, 2, rng()), roll: -mix(0.4, 1.4, rng()), life: mix(5.6, 3, fast) * mix(0.9, 1.1, rng()) * mix(0.5, 1, size), shade: mix(0.95, 1.2, rng()) * mix(0.75, 1, size), body: mix(0.8, 0.97, rng()) * mix(0.5, 1, size), wear: [0.02, 0.85], drag: mix(1.6, 2.3, rng()), foot, z: 1 + rng() }));
    }
  }
  // Then the column: big slow billows out of the foot, turning over as they climb.
  const s = t - b.at - 0.2;
  if (s > 0 && t < land + 0.5) {
    const strong = step01(0, 0.7, s) * (1 - step01(land - b.at - 0.4, land - b.at + 0.3, s));
    for (let k = often(27 * m * (0.25 + 0.75 * strong)); k > 0; k--) {
      const out = rng() + rng() - 1;
      const r = mix(38, 74, rng()) * size;
      list.push(puff(rng, { x: mix(x0, x1, 0.5 + out * 0.62), y: foot + mix(6, 52, rng()) * size, vx: out * mix(60, 210, rng()) * size, vy: -mix(140, 450, rng() * (1 - Math.abs(out) * 0.6)) * size * (0.45 + 0.55 * strong), r, grow: mix(24, 46, rng()) * size, tall: mix(0.85, 1.05, rng()), spin: out * 0.9, roll: -mix(0.7, 1.5, rng()), life: mix(4, 5.8, rng()) * mix(0.5, 1, size), shade: mix(0.88, 1.1, rng()) * mix(0.8, 1, size), body: mix(0.8, 0.97, rng()) * mix(0.5, 1, size), wear: [0.02, 0.9], drag: mix(1, 1.4, rng()), lift: 3 * size, foot, z: 0.3 + rng() * 0.9 }));
    }
  }
  // Fine curls breaking out of the big ones.
  if (s > 0.25 && t < land + 1.1) {
    for (let k = often(34 * m); k > 0; k--) {
      const from = list[Math.floor(rng() * list.length)];
      if (!from || from.kind !== 0 || from.foot !== foot || from.thin > 0 || from.r < 34 * size || from.age > 1.6) continue;
      const a = mix(-2.9, -0.24, rng());
      list.push(puff(rng, { x: from.x + Math.cos(a) * from.r * 0.72, y: from.y + Math.sin(a) * from.r * from.tall * 0.72, vx: from.vx + Math.cos(a) * 46 * size, vy: from.vy + Math.sin(a) * 40 * size, r: mix(14, 30, rng()) * size, grow: mix(16, 34, rng()) * size, spin: Math.cos(a) * 1.8, roll: -mix(1, 2, rng()), life: mix(1.6, 3, rng()), body: mix(0.5, 0.8, rng()) * mix(0.5, 1, size), thin: 0.4, wear: [0.03, 0.85], drag: from.drag, foot, z: from.z - 0.02 }));
    }
  }
  // A thin haze along the way it fell.
  if (speed > 0) {
    for (let k = often(18 * m); k > 0; k--) {
      list.push(puff(rng, { x: mix(x0 - 20, x1 + 20, rng()), y: mix(roof + 40, foot, rng()), vx: mix(-24, 24, rng()), vy: speed * mix(0.1, 0.35, rng()), r: mix(40, 80, rng()) * size, grow: mix(20, 44, rng()) * size, roll: -0.5, life: mix(1.4, 2.8, rng()), body: mix(0.25, 0.5, rng()), thin: 1, wear: [0.1, 0.7], drag: 1.2, foot, z: rng() * 2 }));
    }
  }
  // Later some of it rolls over the edge of the low roof, thin, toward the glass.
  const spill = t - b.at - 1.1;
  if (m >= 1 && spill > 0 && t < land + 0.6) {
    for (let k = often(11 * step01(0, 0.4, spill)); k > 0; k--) {
      const u = rng();
      list.push(puff(rng, { x: mix(x0 - 150, x1 + 150, u), y: foot + mix(6, 22, rng()), vx: (u - 0.5) * mix(120, 460, rng()), vy: mix(10, 46, rng()), r: mix(40, 76, rng()), grow: mix(50, 96, rng()), tall: 0.7, roll: 0.8, life: mix(2, 3.4, rng()), body: mix(0.4, 0.7, rng()), thin: 0.9, wear: [0.1, 0.75], drag: 0.9, z: 3 + rng(), near: 1 }));
    }
  }
}
