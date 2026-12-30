/** From a posture (angles, footholds) to the numbers the stage draws: bones of the body and limbs, frames of the wings. */
import { B_FEELER, B_HEAD, B_LEG, B_RING, B_THORAX, BONES, FEELER, HEAD, HINGES, legPair, legSide, LEGS, RING_LONG, RINGS, WAIST } from "./anatomy";
import { WING_ROW } from "./stage";
import { add, along, axesOf, cross, dot, len, mix, mul, norm, place, sub, turn, type Axes, type V3 } from "./vec";

/** One wing. Angles in radians, 0 = flat out from the body. */
export interface Wing {
  /** Up over the back. */
  lift: number;
  /** Forward. */
  sweep: number;
  /** Front edge up. */
  feather: number;
  /** The tip bent up (per length). */
  bend: number;
  /** The rear edge up towards the tip. */
  twist: number;
  /** The rear part curled up. */
  curl: number;
  ripple: number;
}
export const flatWing = (): Wing => ({ lift: 0, sweep: 0, feather: 0, bend: 0, twist: 0, curl: 0, ripple: 0 });

export interface Posture {
  size: number;
  at: V3;
  axes: Axes;
  /** Tail down, tail to its right (radians over the whole length), 0..1 breathed out. */
  tail: { down: number; side: number; breath: number };
  head: { yaw: number; pitch: number };
  /** Left, right: out to the side, up, bent. */
  feelers: { out: number; up: number; curl: number }[];
  /** Where the claws are (world), leg order of anatomy.ts. */
  feet: V3[];
  /** Fore left, fore right, hind left, hind right. */
  wings: Wing[];
  /** 0 = crumpled as it left the cocoon, 1 = spread. */
  fill: number;
  folds: number;
}

export const newBones = (): Float32Array => new Float32Array(BONES * 12);

function setBone(out: Float32Array, i: number, at: V3, [r, u, f]: Axes, size: number, tall = 1, long = 1): void {
  let k = i * 12;
  for (let row = 0; row < 3; row++) {
    out[k++] = r[row] * size;
    out[k++] = u[row] * size * tall;
    out[k++] = f[row] * size * long;
    out[k++] = at[row];
  }
}

export interface LegPose {
  hip: V3;
  knee: V3;
  ankle: V3;
  claw: V3;
}
/** Two bones and a foot from the hip to a hold. The foot lies along the ground, and stretches out when the hold is far. Pure. */
export function solveLeg(i: number, at: V3, axes: Axes, size: number, claw: V3): LegPose {
  const leg = LEGS[legPair(i)];
  const side = legSide(i);
  const hip = place(at, axes, [leg.hip[0] * side, leg.hip[1], leg.hip[2]], size);
  const [a, b, c] = [leg.thigh * size, leg.shin * size, leg.foot * size];
  const d = sub(hip, claw);
  const flat = sub(d, mul(axes[1], dot(d, axes[1])));
  const lying = add(claw, norm(add(mul(norm(flat), 0.8), axes[1], 0.6)), c);
  const far = len(sub(lying, hip)) / (a + b);
  const k = Math.max(0, Math.min(1, (far - 0.82) / 0.2));
  let ankle = mix(lying, add(claw, norm(d), c), k);
  let v = sub(ankle, hip);
  let l = len(v);
  const most = (a + b) * 0.998;
  if (l > most) {
    v = mul(v, most / l);
    ankle = add(hip, v);
    l = most;
  }
  const least = Math.abs(a - b) * 1.05 + 1e-3;
  const span = Math.max(l, least);
  const dir = norm(v);
  const rough = along(axes, [side * 0.75, 1, [0.25, 0, -0.45][legPair(i)]]);
  const pole = norm(sub(rough, mul(dir, dot(rough, dir))));
  const x = (a * a - b * b + span * span) / (2 * span);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  return { hip, knee: add(add(hip, dir, x), pole, h), ankle, claw };
}

export function poseBones(p: Posture, out: Float32Array): void {
  const { at, axes, size } = p;
  setBone(out, B_THORAX, at, axes, size, 1 - 0.012 * p.tail.breath);
  const [r, u, f] = axes;
  // Head.
  const headAt = place(at, axes, HEAD.at, size);
  const hf = turn(turn(f, u, -p.head.yaw), r, p.head.pitch);
  const head = axesOf(hf, u);
  setBone(out, B_HEAD, headAt, head, size);
  // Tail: ring after ring, each turned a little further.
  let joint = place(at, axes, WAIST, size);
  const long = 1 + 0.13 * (0.5 - p.tail.breath);
  for (let i = 0; i < RINGS.length; i++) {
    const share = (i + 0.6) / RINGS.length;
    const tf = turn(turn(f, r, p.tail.down * share * 1.25), u, p.tail.side * share * 1.25);
    const ax = axesOf(tf, u);
    const swell = 1 - 0.075 * p.tail.breath * (i < 4 ? 1 : 0.4);
    setBone(out, B_RING + i, joint, ax, size, swell, long);
    joint = add(joint, ax[2], -RING_LONG * size * long);
  }
  // Feelers.
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1;
    const w = p.feelers[s];
    let base = place(headAt, head, [FEELER.at[0] * side, FEELER.at[1], FEELER.at[2]], size);
    for (let k = 0; k < FEELER.parts; k++) {
      const out0 = w.out + w.curl * k * 0.55;
      const up0 = w.up - w.curl * k * 0.35;
      const df = along(head, [Math.sin(out0) * Math.cos(up0) * side, Math.sin(up0), Math.cos(out0) * Math.cos(up0)]);
      const ax = axesOf(df, along(head, [side * 0.35, 1, -0.2]));
      setBone(out, B_FEELER + s * FEELER.parts + k, base, ax, size);
      base = add(base, df, (FEELER.long / FEELER.parts) * size);
    }
  }
  for (let i = 0; i < 6; i++) {
    const { hip, knee, ankle, claw } = solveLeg(i, at, axes, size, p.feet[i]);
    const k = B_LEG + i * 3;
    const hint = cross(sub(knee, hip), sub(ankle, knee));
    const hinge: V3 = len(hint) > 1e-3 ? norm(hint) : r;
    setBone(out, k, hip, axesOf(sub(knee, hip), cross(hinge, sub(knee, hip))), size);
    setBone(out, k + 1, knee, axesOf(sub(ankle, knee), cross(hinge, sub(ankle, knee))), size);
    setBone(out, k + 2, ankle, axesOf(sub(claw, ankle), u), size);
  }
}

/** A wing's hinge frame: out, forward, its upper side. */
export function wingFrame([r, u, f]: Axes, side: number, w: Pick<Wing, "lift" | "sweep" | "feather">): [V3, V3, V3] {
  const o = mul(r, side);
  const [cl, sl, cs, ss, cf, sf] = [Math.cos(w.lift), Math.sin(w.lift), Math.cos(w.sweep), Math.sin(w.sweep), Math.cos(w.feather), Math.sin(w.feather)];
  const o1 = add(mul(o, cl), u, sl);
  const n1 = add(mul(u, cl), o, -sl);
  const o2 = add(mul(o1, cs), f, ss);
  const f2 = add(mul(f, cs), o1, -ss);
  return [o2, add(mul(f2, cf), n1, sf), add(mul(n1, cf), f2, -sf)];
}

export interface WingLook {
  light: number;
  /** Which wing is torn is told by the seed. */
  glow: number;
  alpha: number;
  fill: number;
  folds: number;
}
export function setWing(out: Float32Array, row: number, kind: 0 | 1, side: number, hinge: V3, frame: readonly [V3, V3, V3], size: number, w: Wing, look: WingLook, torn: boolean): void {
  let k = row * WING_ROW;
  const [x, y, z] = frame;
  for (let i = 0; i < 3; i++) {
    out[k++] = x[i] * size;
    out[k++] = y[i] * size;
    out[k++] = z[i] * size;
    out[k++] = hinge[i];
  }
  out[k++] = kind;
  out[k++] = side;
  out[k++] = look.fill;
  out[k++] = look.folds;
  out[k++] = w.bend;
  out[k++] = w.twist;
  out[k++] = w.curl;
  out[k++] = w.ripple;
  out[k++] = look.light;
  out[k++] = torn ? 1 : side < 0 ? 0.13 : 0.41;
  out[k++] = look.glow;
  out[k++] = look.alpha;
}

/** Writes the four wings, the farther ones first, from row `row`. */
export function poseWings(p: Posture, eye: V3, out: Float32Array, row: number, light = 1): void {
  const look: WingLook = { light, glow: 0, alpha: 1, fill: p.fill, folds: p.folds };
  const sides = [0, 1].map((s) => {
    const side = s ? 1 : -1;
    const made = ([0, 1] as const).map((kind) => {
      const w = p.wings[kind * 2 + s];
      const h = HINGES[kind];
      return { kind, w, hinge: place(p.at, p.axes, [h[0] * side, h[1], h[2]], p.size), frame: wingFrame(p.axes, side, w) };
    });
    const mid = add(made[0].hinge, made[0].frame[0], p.size * 0.5);
    // Seen from above the fore wing lies over the hind wing, from below under it.
    const above = dot(made[0].frame[2], sub(eye, mid)) > 0;
    return { side, made: above ? [made[1], made[0]] : made, z: mid[2] };
  });
  sides.sort((a, b) => a.z - b.z);
  let k = row;
  for (const s of sides) for (const m of s.made) setWing(out, k++, m.kind, s.side, m.hinge, m.frame, p.size, m.w, look, m.kind === 0 ? s.side > 0 : s.side < 0);
}
