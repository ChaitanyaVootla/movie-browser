/** How the pieces hang, are dragged together and fly apart again. Pure state, world units (one = about half the hammer). */
import { clamp, stepSpring, type Rng, type Spring } from "../kit";
import { BODY, PAIRS } from "./pieces";
import { ALL, type PieceState } from "./scene";

export type Act = "rest" | "pull" | "whole";
interface Part {
  /** 1 = hanging apart, 0 = in its place. */
  e: Spring;
  x: Spring;
  y: Spring;
  /** Extra turn (roll, and half of it as yaw). */
  spin: Spring;
}
/** Lightning asked for this step: between two body pieces, or from the sky to one. */
export interface Strike {
  from: number | "sky";
  to: number;
  /** 0..1: thickness, light, life. */
  power: number;
}
export interface Shards {
  act: Act;
  t: number;
  parts: Part[];
  /** Light in the breaks, 0..1.2. */
  glow: number;
  nextStrike: number;
}
const REST_GLOW = 0.13;
/** Seconds of each strike of the pull, and how far together the pieces are after it. */
export const PULL: readonly (readonly [number, number])[] = [
  [0, 0.14], [0.17, 0.22], [0.34, 0.36], [0.5, 0.44], [0.64, 0.58], [0.78, 0.68], [0.9, 0.78], [1.02, 0.87], [1.12, 0.94], [1.2, 1],
];
export const WHOLE_AT = 1.36;
/** How long it holds: one breath. */
export const HOLD = 0.85;

const zero = (): Spring => ({ x: 0, v: 0 });
export const createShards = (): Shards => ({
  act: "rest",
  t: 0,
  parts: ALL.map(() => ({ e: { x: 1, v: 0 }, x: zero(), y: zero(), spin: zero() })),
  glow: REST_GLOW,
  nextStrike: 0,
});
export const states = (s: Shards): PieceState[] =>
  s.parts.map((p) => ({ e: Math.max(p.e.x, 0), push: [p.x.x, p.y.x, 0], spin: [p.spin.x * 0.5, p.spin.x * 0.3, p.spin.x] }));

export function strike(s: Shards): boolean {
  if (s.act !== "rest") return false;
  Object.assign(s, { act: "pull", t: 0, nextStrike: 0 });
  return true;
}
/** A small arc at rest: it tugs its two pieces toward each other. */
export function idleArc(s: Shards, rng: Rng): Strike {
  const [a, b] = PAIRS[Math.floor(rng() * PAIRS.length) % PAIRS.length];
  for (const i of [a, b]) {
    s.parts[i].e.v -= 0.4 + 0.3 * rng();
    s.parts[i].spin.v += (rng() - 0.5) * 0.25;
  }
  s.glow = Math.max(s.glow, 0.32);
  return { from: a, to: b, power: 0.35 + 0.25 * rng() };
}
/** The page scrolled: loose things lag. */
export function jolt(s: Shards, dy: number): void {
  if (s.act === "whole") return;
  s.parts.forEach((p, i) => {
    p.y.v += clamp(dy / 60, -1, 1) * (0.25 + 0.5 * (((i * 7) % 5) / 5));
    p.spin.v += clamp(dy / 60, -1, 1) * 0.25 * (i % 2 ? 1 : -1);
  });
}

/**
 * One step. `away(i)` = where the pointer pushes piece i (world units). `out` collects the
 * lightning to show. Returns true while anything moves.
 */
export function stepShards(s: Shards, dt: number, rng: Rng, away: (i: number) => readonly [number, number], out: Strike[]): boolean {
  s.t += dt;
  let together = 0;
  if (s.act === "pull") {
    while (s.nextStrike < PULL.length && s.t >= PULL[s.nextStrike][0]) {
      const k = s.nextStrike++;
      const last = k === PULL.length - 1;
      if (k === 0 || last) out.push({ from: "sky", to: last ? 3 : 4, power: 1 });
      for (let n = 0; n < (k < 3 ? 2 : 3); n++) {
        const [a, b] = PAIRS[(k * 3 + n * 4) % PAIRS.length];
        out.push({ from: a, to: b, power: 0.6 + 0.4 * rng() });
        for (const i of [a, b]) s.parts[i].spin.v += (rng() - 0.5) * 1.6;
      }
      s.glow = Math.max(s.glow, 0.45 + 0.075 * k);
    }
    together = s.nextStrike ? PULL[s.nextStrike - 1][1] : 0;
    if (s.t >= WHOLE_AT) Object.assign(s, { act: "whole", t: 0, glow: 1.15 });
  }
  if (s.act === "whole") {
    together = 1;
    if (s.t >= HOLD) {
      Object.assign(s, { act: "rest", t: 0, glow: 1 });
      together = 0;
      s.parts.forEach((p, i) => {
        p.e.v = (i < BODY.length ? 5.5 : 9) + 3 * rng();
        p.spin.v += (rng() - 0.5) * (i < BODY.length ? 7 : 20);
      });
      for (const n of [0, 2, 4, 7]) out.push({ from: PAIRS[n][0], to: PAIRS[n][1], power: 0.8 });
    }
  }
  const floor = s.act === "whole" ? 0.3 : REST_GLOW;
  s.glow = floor + (s.glow - floor) * Math.exp(-dt * (s.act === "whole" ? 3.4 : s.act === "pull" ? 1.2 : 2.2));
  let moving = s.act !== "rest" || s.glow > REST_GLOW + 0.03;
  const pulled = s.act !== "rest";
  s.parts.forEach((p, i) => {
    const [ax, ay] = s.act === "rest" ? away(i) : [0, 0];
    stepSpring(p.e, 1 - together, dt, s.act === "whole" ? 6 : pulled ? 3.6 : 0.5 + 0.03 * (i % 5), s.act === "whole" ? 1 : pulled ? 0.62 : 0.52);
    stepSpring(p.x, ax, dt, pulled ? 3 : 1.1, 0.72);
    stepSpring(p.y, ay, dt, pulled ? 3 : 1.1, 0.72);
    stepSpring(p.spin, 0, dt, pulled ? 3.4 : 0.45, pulled ? 0.8 : 0.55);
    if (Math.abs(p.e.x - 1 + together) + Math.abs(p.x.x - ax) + Math.abs(p.y.x - ay) + Math.abs(p.spin.x) > 0.012 || Math.abs(p.e.v) + Math.abs(p.x.v) + Math.abs(p.y.v) + Math.abs(p.spin.v) > 0.05) moving = true;
  });
  return moving;
}
