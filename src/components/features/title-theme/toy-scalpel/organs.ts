import { createRng } from "../kit";
import { add, blend, cross, curve, drape, ellipsoid, normalOf, section, tube, unit, type Line, type Solid, type V3 } from "./contours";

export type OrganName = "heart" | "lungs" | "hand";
export const ORGANS: readonly OrganName[] = ["heart", "lungs", "hand"];
/** Work that may be done a slice at a time. */
type Steps = Generator<void, Line[]>;

const cuts = function* (f: Solid, o: { axis: V3; from: number; to: number; count: number; half: number; weight: number; start: number; end: number; grid?: number }): Steps {
  const w = unit(o.axis), u = unit(cross(Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], w)), v = cross(w, u), lines: Line[] = [];
  for (let i = 0; i < o.count; i++) {
    const k = i / Math.max(1, o.count - 1), h = o.from + (o.to - o.from) * k;
    for (const points of section(f, add([0, 0, 0], w, h), u, v, o.half, o.grid ?? 46)) {
      const at = o.start + (o.end - o.start) * k * 0.78;
      lines.push({ points, normals: points.map((p) => normalOf(f, p)), weight: o.weight, from: at, to: at + (o.end - o.start) * 0.22 });
    }
    yield;
  }
  return lines;
};
const onSkin = (f: Solid, points: V3[], weight: number, from: number, to: number): Line => ({ points, normals: points.map((p) => normalOf(f, p)), weight, from, to });

/** Seen from the front: its point down to our right, the great vessels on top. */
function heartSolid(): Solid {
  const muscle = blend(
    [
      tube([0.12, 0.04, -0.1], [0.4, -0.72, 0.06], 0.44, 0.13), // left ventricle
      tube([-0.2, 0.02, 0.12], [0.26, -0.62, 0.18], 0.36, 0.13), // right ventricle
      ellipsoid([-0.5, 0.2, -0.04], [0.24, 0.33, 0.28]), // right atrium
      ellipsoid([0.38, 0.32, -0.12], [0.2, 0.17, 0.22]), // left atrium's ear
      ellipsoid([0.02, 0.3, -0.34], [0.36, 0.26, 0.2]), // left atrium
    ],
    0.11,
  );
  const arch: V3[] = curve<V3>([[-0.1, 0.2, 0.02], [-0.17, 0.52, 0.06], [-0.13, 0.8, 0.0], [0.06, 0.93, -0.12], [0.24, 0.8, -0.26], [0.27, 0.5, -0.36]], 2);
  const pipes: Solid[] = arch.slice(1).map((p, i) => tube(arch[i], p, 0.135));
  const trunk: V3[] = curve<V3>([[-0.06, 0.14, 0.32], [0.05, 0.38, 0.26], [0.14, 0.58, 0.08], [0.2, 0.62, -0.08]], 2);
  pipes.push(...trunk.slice(1).map((p, i) => tube(trunk[i], p, 0.135)));
  pipes.push(tube([0.18, 0.6, -0.04], [0.62, 0.64, -0.16], 0.1, 0.075), tube([0.1, 0.56, -0.14], [-0.66, 0.5, -0.22], 0.095, 0.07)); // to the lungs
  pipes.push(tube([-0.44, 0.3, -0.06], [-0.4, 1.02, -0.06], 0.105), tube([-0.42, -0.02, -0.14], [-0.4, -0.5, -0.16], 0.105)); // the great veins
  pipes.push(tube([-0.1, 0.88, -0.04], [-0.17, 1.16, -0.02], 0.062, 0.055), tube([0.05, 0.96, -0.12], [0.05, 1.2, -0.12], 0.05), tube([0.18, 0.9, -0.2], [0.25, 1.16, -0.2], 0.052));
  return blend([muscle, ...pipes], 0.055);
}
type P2 = readonly [number, number];
/** The arteries that lie on it: down the groove between the chambers and round the right side, with their twigs. */
function coronaries(rng: () => number): { path: P2[]; weight: number }[] {
  const down: P2[] = [[0.1, 0.24], [0.17, 0.1], [0.2, -0.08], [0.25, -0.26], [0.31, -0.45], [0.36, -0.62], [0.41, -0.78]];
  const round: P2[] = [[-0.2, 0.2], [-0.3, 0.12], [-0.37, 0.0], [-0.38, -0.14], [-0.31, -0.28], [-0.2, -0.39]];
  const edge: P2[] = [[-0.33, -0.24], [-0.16, -0.42], [0.04, -0.57], [0.22, -0.7]];
  const out = [{ path: curve(down, 7), weight: 1.7 }, { path: curve(round, 7), weight: 1.6 }, { path: curve(edge, 7), weight: 1.1 }];
  const twig = (from: P2, angle: number, length: number, weight: number, depth: number) => {
    const knots: P2[] = [from];
    let a = angle, [x, y] = from;
    for (let i = 0; i < 4; i++) {
      a += (rng() - 0.5) * 0.55;
      x += Math.cos(a) * length * 0.25;
      y += Math.sin(a) * length * 0.25;
      knots.push([x, y]);
    }
    out.push({ path: curve(knots, 5), weight });
    if (depth > 0) for (const i of [2, 3]) twig(knots[i], a + (rng() > 0.5 ? 1 : -1) * (0.5 + rng() * 0.4), length * 0.55, weight * 0.75, depth - 1);
  };
  for (const i of [1, 2, 3, 4]) twig(down[i], -0.75 - i * 0.12, 0.42 - i * 0.05, 1, 1);
  for (const i of [2, 3]) twig(down[i], -2.35, 0.24, 0.8, 0);
  for (const i of [2, 3, 4]) twig(round[i], -0.5 - i * 0.05, 0.32, 0.9, 1);
  return out;
}
function* heart(): Steps {
  const f = heartSolid();
  const rings = yield* cuts(f, { axis: [-0.2, 1, -0.08], from: -0.94, to: 1.14, count: 38, half: 1.02, weight: 0.8, start: 0, end: 0.66 });
  const sides = yield* cuts(f, { axis: [1, 0.24, 0.1], from: -0.64, to: 0.6, count: 13, half: 1.3, weight: 0.4, start: 0.2, end: 0.74, grid: 56 });
  const vessels: Line[] = [];
  coronaries(createRng(71)).forEach(({ path, weight }, i) => {
    const points = drape(f, path);
    if (points.length > 3) vessels.push(onSkin(f, points, weight, 0.5 + Math.min(i, 12) * 0.022, 0.78 + Math.min(i, 12) * 0.017));
  });
  return [...rings, ...sides, ...vessels];
}

/** Two lungs hung from a ringed windpipe, the airways branching inside them. */
function lung(side: 1 | -1): Solid {
  // Seen from the front his left lung is on our right: narrower, with the notch the heart lies in.
  const s = side, slim = s > 0 ? 0.9 : 1;
  const body = blend([ellipsoid([s * 0.52, 0.12, -0.02], [0.33 * slim, 0.72, 0.36]), ellipsoid([s * 0.6, -0.32, -0.04], [0.4 * slim, 0.46, 0.4])], 0.16);
  const heartRoom = ellipsoid([0.12, -0.36, 0.24], [0.36, 0.42, 0.4]);
  return (x, y, z) => {
    const base = -0.62 + 0.16 * (1 - Math.min(1, ((x - s * 0.55) * 2.2) ** 2)) - 0.12 * Math.abs(x) + 0.1 * z; // the dome of the diaphragm
    return Math.max(body(x, y, z), base - y, -heartRoom(x, y, z), 0.13 - s * x);
  };
}
function airways(rng: () => number): Line[] {
  const lines: Line[] = [];
  const grow = (from: V3, dir: V3, length: number, weight: number, depth: number, at: number, s: number) => {
    const bend: V3 = [(rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3];
    const mid = add(from, unit(add(dir, bend, 0.4)), length * 0.5), end = add(from, unit(add(dir, bend, 0.8)), length);
    lines.push({ points: curve<V3>([from, mid, end], 4), weight, from: at, to: at + 0.09 });
    if (depth === 0) return;
    const across = unit(cross(dir, [rng() - 0.5, rng() - 0.5, 1]));
    for (const k of [-1, 1]) {
      const next = unit(add(add(dir, across, k * (0.55 + rng() * 0.35)), [s * 0.14, -0.08, 0]));
      grow(end, next, length * (0.7 + rng() * 0.12), weight * 0.72, depth - 1, at + 0.075, s);
    }
  };
  for (const s of [-1, 1]) {
    const fork: V3 = [0, 0.36, 0], root: V3 = [s * 0.27, 0.2, 0];
    lines.push({ points: curve<V3>([fork, [s * 0.11, 0.29, 0], root], 5), weight: 1.5, from: 0.2, to: 0.3 });
    for (const dir of [[s * 0.75, 0.75, 0.1], [s * 0.9, -0.05, 0.25], [s * 0.45, -0.9, -0.1]] as V3[]) grow(root, unit(dir), 0.23, 1.5, 4, 0.3, s);
  }
  return lines;
}
function* lungs(): Steps {
  const out: Line[] = [];
  const pipe = 0.075;
  for (let i = 0; i < 13; i++) {
    const y = 1.08 - i * 0.052, ring: V3[] = [];
    for (let k = 0; k <= 20; k++) ring.push([Math.sin((k / 20) * 6.283) * pipe, y, Math.cos((k / 20) * 6.283) * pipe]);
    out.push({ points: ring, normals: ring.map((p) => unit([p[0], 0, p[2]])), weight: 1.1, from: i * 0.014, to: i * 0.014 + 0.05 });
  }
  for (const s of [-1, 1]) out.push({ points: curve<V3>([[s * pipe, 1.1, 0], [s * pipe, 0.52, 0], [s * 0.12, 0.42, 0], [s * 0.29, 0.25, 0]], 5), weight: 1.1, from: 0, to: 0.24 });
  for (const s of [-1, 1] as const) {
    const f = lung(s);
    out.push(...(yield* cuts(f, { axis: [0, 1, 0.12], from: -0.78, to: 0.82, count: 22, half: 1.05, weight: 0.62, start: 0.12, end: 0.8 })));
    out.push(...(yield* cuts(f, { axis: [1, 0, 0], from: s * 0.2, to: s * 0.86, count: 6, half: 0.98, weight: 0.34, start: 0.3, end: 0.85 })));
    const splits: P2[][] = s < 0 ? [[[-0.2, 0.06], [-0.5, 0.05], [-0.88, -0.02]], [[-0.3, -0.66], [-0.5, -0.4], [-0.86, -0.02]]] : [[[0.42, -0.62], [0.56, -0.25], [0.8, 0.2]]];
    for (const split of splits) out.push(onSkin(f, drape(f, curve(split, 9)), 1.5, 0.66, 0.9));
  }
  out.push(...airways(createRng(12)));
  return out;
}

/** The bones of a right hand, back toward us: each turned like a spindle, thin in the middle, knuckled at the ends. */
function bone(a: V3, b: V3, thick: number, at: number, out: Line[]): void {
  const w = unit(add(b, a, -1)), u = unit(cross(w, [0, 0, 1])), v = cross(w, u), length = Math.hypot(...add(b, a, -1));
  const radius = (t: number) => {
    const cap = Math.min(0.3, (thick * 0.85) / length), s = Math.min(1, Math.min(t, 1 - t) / cap);
    const out = Math.min(1, Math.abs(t - 0.47) * 2), base = t < 0.47 ? 1.12 : 1;
    return thick * Math.sqrt(Math.max(0, 1 - (1 - s) ** 2)) * (0.5 + 0.54 * out ** 2.6 * base);
  };
  const point = (t: number, q: number): V3 => {
    const bow = Math.sin(t * Math.PI) * thick * 0.22, r = radius(t) * (1 + 0.1 * Math.sin(q * 3 + thick * 40));
    return add(add(add(a, w, t * length), u, Math.cos(q) * r), v, Math.sin(q) * r * 0.82 + bow);
  };
  const nrm = (q: number): V3 => unit(add([u[0] * Math.cos(q), u[1] * Math.cos(q), u[2] * Math.cos(q)], v, Math.sin(q)));
  for (let k = 0; k < 8; k++) {
    const q = (k / 8) * 6.283, points: V3[] = [];
    for (let i = 0; i <= 26; i++) points.push(point(0.5 - 0.5 * Math.cos((i / 26) * Math.PI), q));
    out.push({ points, normals: points.map(() => nrm(q)), weight: 0.75, from: at + k * 0.004, to: at + 0.1 + k * 0.004 });
  }
  for (const t of [0.05, 0.12, 0.2, 0.8, 0.88, 0.95]) {
    const points: V3[] = [], normals: V3[] = [];
    for (let k = 0; k <= 16; k++) {
      points.push(point(t, (k / 16) * 6.283));
      normals.push(nrm((k / 16) * 6.283));
    }
    out.push({ points, normals, weight: 0.8, from: at + 0.06, to: at + 0.13 });
  }
}
/** Knuckle, then the joints of each finger: angle from upright, lengths, thickness. */
const FINGERS = [
  { base: [-0.2, -0.32], knuckle: [-0.29, 0.14], lean: 0.16, bones: [0.32, 0.2, 0.14], thick: 0.056 },
  { base: [-0.07, -0.29], knuckle: [-0.08, 0.2], lean: 0.03, bones: [0.36, 0.23, 0.15], thick: 0.058 },
  { base: [0.06, -0.31], knuckle: [0.12, 0.15], lean: -0.1, bones: [0.33, 0.22, 0.15], thick: 0.053 },
  { base: [0.17, -0.36], knuckle: [0.3, 0.05], lean: -0.25, bones: [0.26, 0.16, 0.13], thick: 0.047 },
] as const;
const WRIST: { c: V3; r: V3 }[] = [
  { c: [-0.25, -0.41, 0.02], r: [0.07, 0.06, 0.07] }, { c: [-0.15, -0.4, 0], r: [0.05, 0.06, 0.07] }, { c: [-0.04, -0.42, 0], r: [0.066, 0.1, 0.08] }, { c: [0.1, -0.44, 0.02], r: [0.075, 0.08, 0.08] },
  { c: [-0.18, -0.54, 0.02], r: [0.095, 0.066, 0.075] }, { c: [-0.03, -0.57, 0], r: [0.07, 0.066, 0.08] }, { c: [0.1, -0.56, -0.01], r: [0.062, 0.06, 0.07] }, { c: [0.15, -0.53, 0.07], r: [0.04, 0.045, 0.04] },
];
function* hand(): Steps {
  const out: Line[] = [];
  FINGERS.forEach((f, i) => {
    const at = 0.24 + i * 0.05;
    let p: V3 = [f.knuckle[0], f.knuckle[1], 0.03];
    bone([f.base[0], f.base[1], 0], p, f.thick * 1.18, at, out);
    f.bones.forEach((l, k) => {
      const a = f.lean * (1 + k * 0.25), curl = 0.16 + k * 0.2, dir: V3 = [-Math.sin(a) * Math.cos(curl), Math.cos(a) * Math.cos(curl), -Math.sin(curl)];
      const from = add(p, dir, 0.022);
      p = add(from, dir, l);
      bone(from, p, f.thick * (1 - k * 0.16), at + 0.12 + k * 0.1, out);
    });
  });
  yield;
  bone([-0.27, -0.45, 0.05], [-0.5, -0.12, 0.12], 0.068, 0.22, out);
  bone([-0.52, -0.09, 0.12], [-0.64, 0.16, 0.12], 0.056, 0.36, out);
  bone([-0.65, 0.185, 0.12], [-0.7, 0.37, 0.09], 0.048, 0.48, out);
  bone([-0.13, -0.66, 0], [-0.16, -1.5, -0.02], 0.12, 0, out);
  bone([0.12, -0.67, -0.02], [0.13, -1.5, -0.04], 0.078, 0.03, out);
  yield;
  for (const [i, { c, r }] of WRIST.entries())
    out.push(...(yield* cuts(ellipsoid(c, r), { axis: [0.3, 1, 0.2], from: dotY(c) - r[1] * 0.86, to: dotY(c) + r[1] * 0.86, count: 5, half: 0.9, weight: 0.7, start: 0.12 + i * 0.012, end: 0.3 + i * 0.012, grid: 90 })));
  // The forearm is only begun: its lines stop above the ruler.
  return out.flatMap((l) => {
    const keep = l.points.findIndex((p) => p[1] < -0.98);
    if (keep < 0) return [l];
    return keep > 2 ? [{ ...l, points: l.points.slice(0, keep), normals: l.normals?.slice(0, keep) }] : [];
  });
}
const TILT = unit([0.3, 1, 0.2]);
const dotY = (c: V3): number => c[0] * TILT[0] + c[1] * TILT[1] + c[2] * TILT[2];

const MAKERS: Record<OrganName, () => Steps> = { heart, lungs, hand };
/** Draws an organ a slice at a time: call `next()` until it is done. */
export const drawOrgan = (name: OrganName): Steps => MAKERS[name]();
/** All of it at once (tests, the still picture). */
export function organLines(name: OrganName): Line[] {
  const steps = drawOrgan(name);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}
