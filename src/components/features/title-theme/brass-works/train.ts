/**
 * The train: which wheel turns which, how fast, and the little play between the teeth. One number runs it
 * all, the escape wheel's angle `e` (growing = time goes on). Pure.
 */
import { clamp } from "../kit";

export const TAU = Math.PI * 2;

/** Teeth: barrel -> pinion of the centre wheel -> third wheel -> escape wheel; the hour wheel and the far wheel hang on the centre pinion. */
export const TEETH = { barrel: 72, leaf: 12, centre: 60, third: 48, escape: 15, hour: 110, farLeaf: 14, far: 72, ratchet: 26 } as const;

/** Wheels in the order the power runs. `e` turns this many times faster than each. */
export const WHEELS = ["escape", "third", "centre", "barrel", "hour", "far"] as const;
export type Wheel = (typeof WHEELS)[number];
/** The wheel each one hangs on (towards the escapement), its way round (1 = anticlockwise on screen) and how many turns of `e` make one of its own. */
const thirdPer = TEETH.third / TEETH.leaf;
const centrePer = thirdPer * (TEETH.centre / TEETH.leaf);
const hourPer = centrePer * (TEETH.hour / TEETH.leaf);
export const GEARING: Record<Wheel, { from: Wheel | null; way: 1 | -1; per: number; teeth: number }> = {
  escape: { from: null, way: 1, per: 1, teeth: TEETH.escape },
  third: { from: "escape", way: -1, per: thirdPer, teeth: TEETH.third },
  centre: { from: "third", way: 1, per: centrePer, teeth: TEETH.centre },
  barrel: { from: "centre", way: -1, per: centrePer * (TEETH.barrel / TEETH.leaf), teeth: TEETH.barrel },
  hour: { from: "centre", way: -1, per: hourPer, teeth: TEETH.hour },
  far: { from: "hour", way: 1, per: hourPer * (TEETH.far / TEETH.farLeaf), teeth: TEETH.far },
};

/** Play between two teeth, as a share of the pitch, to each side of the middle. */
export const PLAY = 0.045;

/** Every wheel's own progress in turns of `e` (1 = as far as `e` = 1 would bring it). */
export type Train = Record<Wheel, number>;
export const newTrain = (): Train => ({ escape: 0, third: 0, centre: 0, barrel: 0, hour: 0, far: 0 });

/** The play of the mesh between a wheel and the one it hangs on, in units of `e`. */
export function playOf(w: Wheel): number {
  const g = GEARING[w];
  // One tooth of this wheel's rim at the mesh. The hour wheel hangs on the centre PINION, the same holds: its own teeth count.
  return ((PLAY * TAU) / g.teeth) * g.per;
}

/**
 * Turns the train by turning one wheel: the neighbours follow only once the play is used up.
 * `push` (-1..1) is the mainspring leaning on the train: it takes the play up on its side, by `step` at most.
 */
export function drive(t: Train, by: Wheel, to: number, push = 0, step = 0): void {
  t[by] = to;
  const done = new Set<Wheel>([by]);
  const queue: Wheel[] = [by];
  while (queue.length) {
    const w = queue.shift()!;
    for (const o of WHEELS) {
      const [hangs, mesh] = GEARING[o].from === w ? [true, o] : GEARING[w].from === o ? [true, w] : [false, w];
      if (!hangs || done.has(o)) continue;
      const play = playOf(mesh);
      let v = clamp(t[o], t[w] - play, t[w] + play);
      // The barrel pushes from its end; what only hangs on (hour, far) drags behind.
      if (push && step > 0) {
        const want = o === "hour" || o === "far" ? t[w] - play * push : (o === "escape" ? -1 : 1) * play * push + t[w];
        v += clamp(want - v, -step, step);
      }
      t[o] = v;
      done.add(o);
      queue.push(o);
    }
  }
}

/** The wheel's angle on screen (anticlockwise, radians), without its starting angle. */
export const angleOf = (t: Train, w: Wheel): number => (GEARING[w].way * t[w]) / GEARING[w].per;

/* ---------- the escapement ---------- */

/** The lever swings this far to each side; the wheel goes on by half a tooth per beat. */
export const LEVER_SWING = 0.122;
export const BEAT = TAU / TEETH.escape / 2;

/** Where the lever's swing stands (+1 = entry stone in the wheel, -1 = exit stone) when the wheel is a share `p` (0..1) of a tooth on. */
export function leverAt(p: number): number {
  const q = p - Math.floor(p);
  const half = q < 0.5 ? q * 2 : q * 2 - 1;
  // Locked; the tooth slides over the stone and lifts it; then it drops free onto the other one.
  const swing = half < 0.012 ? (half / 0.012) * 0.2 : half < 0.833 ? 0.2 + ((half - 0.012) / 0.821) * 0.63 : 0.83 + ((half - 0.833) / 0.167) * 0.17;
  return q < 0.5 ? 1 - 2 * swing : 2 * swing - 1;
}

/** The other way round: how much of its half tooth the wheel has gone when the lever has made a share `u` of its swing. */
export function wheelAt(u: number): number {
  if (u <= 0.2) return (Math.max(0, u) / 0.2) * 0.012;
  if (u <= 0.83) return 0.012 + ((u - 0.2) / 0.63) * 0.821;
  return 0.833 + Math.min(1, (u - 0.83) / 0.17) * 0.167;
}

/** The escape wheel's shape and stones, in shares of its radius and in angles from the line to the lever's arbor, anticlockwise (the way it runs). */
export const ESCAPE = {
  /** Distance to the lever's arbor for stones 60 degrees apart. */
  reach: 1 / Math.cos(Math.PI / 6),
  root: 0.74,
  entry: (-30 * Math.PI) / 180,
  exit: (30 * Math.PI) / 180,
  /** Half a stone's width. */
  stone: (5 * Math.PI) / 180,
  /** Lever level: radius of the stone's catching corner and of its far corner, both in shares. */
  lockAt: 1 + Math.tan(Math.PI / 6) * LEVER_SWING * 0.6,
  liftAt: 1 - Math.tan(Math.PI / 6) * LEVER_SWING * 0.66,
} as const;

/** Angle of a tooth's tip (from the line to the lever) when it rests on the entry stone. */
export const FIRST_LOCK = ESCAPE.entry - ESCAPE.stone;

/* ---------- the mainspring ---------- */

export interface Coil {
  /** Turns in all, and the angle (radians) from the inner end where the coil changes from the arbor's side to the wall's side. */
  turns: number;
  middle: number;
}

export const SPRING = { inner: 0.2, outer: 0.83, gap: 0.036, slack: 9.6, wound: 3.2 } as const;

/** Radius of the coil (share of the barrel's radius) at angle `f` from its inner end. */
export function coilRadius(f: number, c: Coil): number {
  const inner = SPRING.inner + (SPRING.gap * f) / TAU;
  const outer = SPRING.outer - (SPRING.gap * (c.turns * TAU - f)) / TAU;
  const s = clamp((f - c.middle) / (TAU * 1.5) + 0.5, 0, 1);
  return Math.min(inner + (outer - inner) * s * s * (3 - 2 * s), SPRING.outer);
}

const lengthOf = (c: Coil): number => {
  const n = 90;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += coilRadius(((i + 0.5) / n) * c.turns * TAU, c);
  return (sum * c.turns * TAU) / n;
};
const LENGTH = lengthOf({ turns: SPRING.slack, middle: TAU * 0.6 });

/** The spring wound to `w` (0 = run down, pressed to the wall; 1 = tight round the arbor): always the same length of steel. */
export function coilOf(w: number): Coil {
  const turns = SPRING.slack + SPRING.wound * clamp(w, 0, 1);
  let [lo, hi] = [-TAU, turns * TAU + TAU];
  for (let i = 0; i < 24; i++) {
    const middle = (lo + hi) / 2;
    if (lengthOf({ turns, middle }) > LENGTH) lo = middle;
    else hi = middle;
  }
  return { turns, middle: (lo + hi) / 2 };
}
