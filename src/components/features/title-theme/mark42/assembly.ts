/**
 * How the plates fly: they burst off, hang, and come home one by one; each one snaps
 * on with a small recoil, the last one late and hard enough to knock the thing askew,
 * and a servo rights it. Pure state, object units and seconds.
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { FOOT_Y, KIND, PARTS } from "./parts";
import { add, axisAngle, conj, IDENTITY, length3, mix3, mul, nlerp, turn, type Quat, type V3 } from "./quat";

type Phase = "home" | "out" | "in" | "away";
interface Piece {
  phase: Phase;
  /** Offset from its seat, extra turn, size (small = far away). */
  off: V3;
  q: Quat;
  scale: number;
  v: V3;
  spin: V3;
  /** When it starts home and how long that takes. */
  leave: number;
  dur: number;
  t: number;
  from: { off: V3; q: Quat; scale: number };
  /** Recoil along its own outward direction after a lock or a rattle. */
  kick: Spring;
}
export interface Assembly {
  pieces: Piece[];
  clock: number;
  busy: boolean;
  /** Lean of the whole thing round its foot, radians, and where the servo wants it. */
  roll: Spring;
  wants: number;
  straighten: number;
  /** Pull of the pointer, 0..1, and its direction in object units. */
  pull: Spring;
  toward: V3;
  /** Light of the repulsor and the moment it last surged. */
  glow: number;
  surge: number;
}
export interface Lock {
  part: number;
  last: boolean;
}
/** The plate that always comes last. */
export const LATE = PARTS.findIndex((p) => p.name === "armR");
/** Home order: the core first, then the hand, plates and fingers from the wrist outward. */
export const ORDER: readonly number[] = PARTS.map((p, i) => ({ i, k: p.kind === KIND.core ? -9 : p.name === "palm" ? -5 : p.name === "lens" ? -4 : p.kind === KIND.plate ? -2 + p.at[1] : 1 + p.at[1] + (i % 3) * 0.13 }))
  .sort((a, b) => a.k - b.k)
  .map((e) => e.i)
  .filter((i) => i !== LATE)
  .concat(LATE);

const CENTER: V3 = [0, -0.05, -0.1];
const rand3 = (rng: () => number): V3 => [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
const seated = (): Piece => ({ phase: "home", off: [0, 0, 0], q: IDENTITY, scale: 1, v: [0, 0, 0], spin: [0, 0, 0], leave: 0, dur: 0.4, t: 0, from: { off: [0, 0, 0], q: IDENTITY, scale: 1 }, kick: { x: 0, v: 0 } });

export const createAssembly = (): Assembly => ({
  pieces: PARTS.map(seated),
  clock: 0,
  busy: false,
  roll: { x: 0, v: 0 },
  wants: 0,
  straighten: 0,
  pull: { x: 0, v: 0 },
  toward: [0, 0, 0],
  glow: 0.4,
  surge: -9,
});

function schedule(a: Assembly, rng: () => number, first: number, gap: number, late: number): void {
  ORDER.forEach((i, n) => {
    const p = a.pieces[i];
    const last = i === LATE;
    p.leave = a.clock + first + n * gap + (last ? late : rng() * gap * 0.8);
    p.dur = last ? 0.34 : 0.34 + rng() * 0.14;
  });
  a.busy = true;
  a.straighten = 0;
}
/** First sight: every plate comes out of the depth of the picture. */
export function arrive(a: Assembly, rng: () => number): void {
  a.pieces.forEach((p) => {
    const r = rand3(rng);
    Object.assign(p, { phase: "away", off: [0.9 + r[0] * 0.75, 0.5 + r[1] * 0.8, -1.2] as V3, q: axisAngle(rand3(rng), 2 + rng() * 2), scale: 0.12 });
  });
  a.glow = 0;
  schedule(a, rng, 0.15, 0.06, 0.5);
}
/** A click: it comes apart. Returns false while it is still putting itself together. */
export function burst(a: Assembly, rng: () => number): boolean {
  if (a.busy) return false;
  a.pieces.forEach((p, i) => {
    const part = PARTS[i];
    const r = rand3(rng);
    const d = add(add(part.at, CENTER, -1), r, 0.35);
    const l = length3(d) || 1;
    const speed = 2.1 + rng() * 1.7 + (i === LATE ? 1 : 0);
    p.phase = "out";
    p.v = i === LATE ? [2.5, 1.5 + rng() * 0.7, 0.6] : [(d[0] / l) * speed + 0.35, (d[1] / l) * speed * 0.8 + 0.35, (d[2] / l) * speed * 0.7 + 0.5];
    p.spin = rand3(rng).map((x) => x * 7) as unknown as V3;
    p.kick = { x: 0, v: 0 };
  });
  a.wants = 0;
  schedule(a, rng, 0.72, 0.066, 0.75);
  return true;
}
/** One plate lifts and re-seats by itself. */
export function rattle(a: Assembly, i: number, v = 1.3): void {
  if (a.pieces[i].phase === "home") a.pieces[i].kick.v += v;
}

function stepPiece(a: Assembly, i: number, dt: number, locks: Lock[]): boolean {
  const p = a.pieces[i];
  if (p.phase === "home") {
    stepSpring(p.kick, 0, dt, 5.5, 0.3);
    if (Math.abs(p.kick.x) < 0.0006 && Math.abs(p.kick.v) < 0.02) p.kick = { x: 0, v: 0 };
    return p.kick.x !== 0 || p.kick.v !== 0;
  }
  if (p.phase === "out") {
    const keep = Math.exp(-3.1 * dt);
    p.v = [p.v[0] * keep, p.v[1] * keep - 0.25 * dt, p.v[2] * keep];
    p.off = add(p.off, p.v, dt);
    const low = Math.max(FOOT_Y + PARTS[i].bound * 0.72 - PARTS[i].at[1], FOOT_Y - PARTS[i].at[1] + 0.13);
    if (p.off[1] < low && p.v[1] < 0) {
      // It drops into the snow and stays there until it is called.
      p.off = [p.off[0], low, p.off[2]];
      p.v = [p.v[0] * 0.4, Math.abs(p.v[1]) * 0.18, p.v[2] * 0.4];
      p.spin = [p.spin[0] * 0.3, p.spin[1] * 0.3, p.spin[2] * 0.3];
    }
    const w = length3(p.spin);
    if (w > 0.01) p.q = mul(axisAngle(p.spin, w * dt), p.q);
    p.spin = [p.spin[0] * Math.exp(-1.6 * dt), p.spin[1] * Math.exp(-1.6 * dt), p.spin[2] * Math.exp(-1.6 * dt)];
    // The late one is thrown away into the distance.
    if (i === LATE) p.scale += (0.16 - p.scale) * (1 - Math.exp(-1.5 * dt));
  }
  if (p.phase !== "in" && a.clock >= p.leave) {
    p.phase = "in";
    p.t = 0;
    p.from = { off: p.off, q: p.q, scale: p.scale };
  }
  if (p.phase === "in") {
    p.t += dt / p.dur;
    if (p.t >= 1) {
      const last = i === LATE;
      Object.assign(p, seated());
      p.kick.v = last ? -2.4 : -1.1;
      locks.push({ part: i, last });
      return true;
    }
    // Drawn in: slow to start, fastest when it hits.
    const e = p.t ** 2.3;
    p.off = add(mix3(p.from.off, [0, 0, 0], e), turn(PARTS[i].turn, [0, 0, 1]), Math.sin(Math.PI * p.t) * 0.14);
    p.q = nlerp(p.from.q, IDENTITY, Math.min(1, p.t * 1.15) ** 1.6);
    p.scale = p.from.scale + (1 - p.from.scale) * p.t ** 1.5;
  }
  return true;
}
/** One step; pushes a Lock for every plate that snapped on. Returns true while anything moves. */
export function stepAssembly(a: Assembly, dt: number, near: number, locks: Lock[]): boolean {
  a.clock += dt;
  let moving = false;
  a.pieces.forEach((_, i) => {
    moving = stepPiece(a, i, dt, locks) || moving;
  });
  for (const l of locks) {
    if (l.last) {
      a.busy = false;
      a.roll.v += 2.5;
      a.wants = 0.165;
      a.straighten = a.clock + 1.25;
      a.surge = a.clock;
    } else a.roll.v += (l.part % 2 ? 1 : -1) * 0.12;
  }
  if (a.straighten && a.clock > a.straighten) a.wants = a.clock > a.straighten + 0.38 ? 0 : 0.07;
  if (a.straighten && a.clock > a.straighten + 0.4) a.straighten = 0;
  stepSpring(a.roll, a.wants, dt, a.wants > 0.1 ? 2.3 : 3.6, a.wants > 0.1 ? 0.3 : 0.72);
  stepSpring(a.pull, a.busy ? 0 : near, dt, 2.4, 1);
  const lens = a.pieces[PARTS.findIndex((p) => p.name === "lens")].phase === "home";
  const since = a.clock - a.surge;
  const goal = !lens ? 0 : a.busy ? 0.16 : 0.4 + 1.1 * Math.exp(-since * 1.3) + 0.35 * clamp(a.pull.x, 0, 1);
  const stutter = a.busy || since < 1.6 ? (Math.sin(a.clock * 61) * Math.sin(a.clock * 23) > 0.35 ? 0.45 : 1) : 1;
  a.glow += (goal * stutter - a.glow) * (1 - Math.exp(-dt * 22));
  const still = Math.abs(a.roll.x - a.wants) < 0.0006 && Math.abs(a.roll.v) < 0.01 && !a.straighten;
  if (still && a.wants === 0) a.roll = { x: 0, v: 0 };
  return moving || !still || a.pull.x > 0.01 || near > 0 || Math.abs(goal - a.glow) > 0.01 || since < 1.6;
}
export interface PartPose {
  at: V3;
  scale: number;
  /** Object to part. */
  inverse: Quat;
}
/** Where part `i` is now, in object space. */
export function poseOf(a: Assembly, i: number): PartPose {
  const part = PARTS[i];
  const p = a.pieces[i];
  const out = turn(part.turn, part.kind === KIND.link ? [0, 0.8, 0.6] : [0, 0, 1]);
  let off = add(p.off, out, p.kick.x);
  if (a.pull.x > 0.01 && part.loose) {
    const k = clamp(a.pull.x, 0, 1) * part.loose;
    const shiver = Math.sin(a.clock * (47 + i * 3.1) + i) * 0.007;
    off = add(add(off, a.toward, k * 0.05), out, k * (0.028 + shiver));
  }
  const lean = axisAngle([0, 0, 1], a.roll.x);
  const foot: V3 = [0, FOOT_Y, 0];
  const at = add(foot, turn(lean, add(add(part.at, off), foot, -1)));
  return { at, scale: p.scale, inverse: conj(mul(lean, mul(p.q, part.turn))) };
}
