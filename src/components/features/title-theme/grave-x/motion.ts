/**
 * The two branches and the grass, pure. World units: the ground is y = 0, the joint of the
 * branches is where the cord is. Somebody pulls the cross out of the stones, turns it, and sets it
 * down again as an X. Nobody hurries.
 */
import { clamp, smoothstep, type createRng } from "../kit";

/** Height of the joint: standing as a cross, and lying over as an X. */
export const UP = 1.24;
export const OVER = 0.67;
const TURN = Math.PI / 4;
export const TIP_S = 2.1;
export const RIGHT_S = 1.9;

export type Mode = "cross" | "tip" | "x" | "right";
export interface Grave {
  mode: Mode;
  t: number;
}
export const createGrave = (): Grave => ({ mode: "cross", t: 0 });

export interface Pose {
  /** The joint. */
  x: number;
  y: number;
  roll: number;
  /** 0 = cross, 1 = X: the stones make room. */
  over: number;
}
/** `t` seconds after the hands take it; the same way back in the other order. */
export function poseOf(g: Grave): Pose {
  if (g.mode === "cross") return { x: 0, y: UP, roll: 0, over: 0 };
  if (g.mode === "x") return { x: 0, y: OVER, roll: TURN, over: 1 };
  const tip = g.mode === "tip";
  const t = g.t / (tip ? TIP_S : RIGHT_S);
  const pull = smoothstep(0, 0.24, t);
  const turn = smoothstep(0.2, 0.74, t);
  const press = smoothstep(0.66, 0.86, t);
  // It gives a little as it comes free, and once more when it is let go.
  const loose = 0.035 * Math.sin(t * 34) * smoothstep(0, 0.06, t) * (1 - smoothstep(0.08, 0.26, t));
  const after = 0.03 * Math.sin((t - 0.84) * 40) * smoothstep(0.84, 0.86, t) * Math.pow(1 - smoothstep(0.86, 1, t), 2);
  const [from, to] = tip ? [UP, OVER] : [OVER, UP];
  const lift = 0.13 * pull * (1 - press);
  return {
    x: 0.03 * Math.sin(Math.PI * turn) * (tip ? 1 : -1),
    y: from + (to - from) * turn + lift,
    roll: (tip ? turn : 1 - turn) * TURN + loose + after,
    over: tip ? smoothstep(0.3, 0.84, t) : 1 - smoothstep(0.1, 0.6, t),
  };
}
/** A click: over it goes; while it is an X, it is put right again. */
export function touch(g: Grave): boolean {
  if (g.mode !== "cross" && g.mode !== "x") return false;
  g.mode = g.mode === "cross" ? "tip" : "right";
  g.t = 0;
  return true;
}
/** Returns true while hands are on it. `landed` = it was set down in this step. */
export function stepGrave(g: Grave, dt: number): { moving: boolean; landed: boolean } {
  if (g.mode !== "tip" && g.mode !== "right") return { moving: false, landed: false };
  const total = g.mode === "tip" ? TIP_S : RIGHT_S;
  const before = g.t / total;
  g.t += dt;
  const landed = before < 0.86 && g.t / total >= 0.86;
  if (g.t >= total) {
    g.mode = g.mode === "tip" ? "x" : "cross";
    g.t = 0;
    return { moving: false, landed };
  }
  return { moving: true, landed };
}

/** One blade: a root on the ground, a height, a set of its own, and how far it is bent now. */
export interface Blade {
  x: number;
  z: number;
  h: number;
  set: number;
  w: number;
  tone: number;
  soft: number;
  bend: number;
  v: number;
}
type Rng = ReturnType<typeof createRng>;
/** Tufts at the two ends of the heap and a few strays; `back` = behind the stones, taller. */
export function growGrass(rng: Rng, back: boolean): Blade[] {
  const tufts = back ? [[-0.66, 24, 0.16], [-0.3, 9, 0.14], [0.36, 12, 0.14], [0.72, 26, 0.16]] : [[-0.82, 30, 0.15], [-0.44, 12, 0.11], [0.1, 9, 0.12], [0.5, 12, 0.1], [0.84, 26, 0.14]];
  return tufts.flatMap(([cx, n, wide]) =>
    Array.from({ length: n }, () => {
      const off = (rng() + rng() - 1) * wide;
      return {
        x: cx + off,
        z: back ? -0.34 - 0.12 * rng() : 0.4 + 0.14 * rng() - 0.28 * Math.max(0, Math.abs(cx) - 0.5),
        h: (back ? 0.2 : 0.09) + (back ? 0.28 : 0.24) * rng() * rng(),
        set: off * 3 + (rng() - 0.5) * 1.1,
        w: 0.0028 + 0.0042 * rng(),
        tone: rng(),
        soft: 0.6 + 0.8 * rng(),
        bend: 0,
        v: 0,
      };
    }),
  );
}
/** Wind (units of bend, signed) pushes every blade by its own softness. Returns true while any still moves. */
export function stepGrass(blades: Blade[], dt: number, wind: (b: Blade) => number): boolean {
  let moving = false;
  const h = Math.min(dt, 0.05) / 3;
  for (const b of blades) {
    const want = clamp(wind(b) * b.soft, -1.1, 1.1);
    const k = 90 / b.soft;
    for (let i = 0; i < 3; i++) {
      b.v += (k * (want - b.bend) - 5.5 * b.v) * h;
      b.bend += b.v * h;
    }
    if (Math.abs(b.v) > 0.03 || Math.abs(b.bend) > 0.012) moving = true;
  }
  return moving;
}
/** A hand passing at `x`: the blades there are knocked over and swing back one after another. */
export function brush(blades: Blade[], x: number, push: number): void {
  for (const b of blades) b.v = clamp(b.v + 6 * push * b.soft * Math.exp(-((b.x - x) ** 2) / 0.03), -9, 9);
}
/** A breath of mountain wind: 0 outside, gusty inside. `x` in units, `t` seconds since it came. */
export const GUST_S = 3.2;
export const gust = (x: number, t: number): number => {
  const k = t - (x + 1) * 0.22;
  return smoothstep(0, 0.7, k) * (1 - smoothstep(GUST_S - 1.7, GUST_S - 0.5, k)) * (0.34 + 0.16 * Math.sin(k * 5.3 + x * 3) + 0.08 * Math.sin(k * 11.7 + x * 7));
};

/** x, y, z, size of every stone in the heap, big ones first. */
export const STONES: readonly number[] = [
  -0.56, 0.08, 0.1, 0.2, -0.27, 0.09, 0.27, 0.21, 0.07, 0.08, 0.31, 0.17, 0.35, 0.09, 0.25, 0.2, 0.61, 0.07, 0.06, 0.18,
  -0.42, 0.1, -0.16, 0.2, 0.02, 0.12, -0.2, 0.22, 0.43, 0.11, -0.14, 0.19,
  -0.32, 0.24, 0.07, 0.17, 0.22, 0.24, 0.09, 0.165, -0.06, 0.25, 0.17, 0.145, 0.13, 0.33, -0.1, 0.12, -0.15, 0.34, -0.06, 0.125,
  -0.74, 0.04, 0.2, 0.085, 0.75, 0.035, 0.22, 0.07,
];
