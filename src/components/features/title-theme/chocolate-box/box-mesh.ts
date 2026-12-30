/** The box, its lid with the satin on it, the little ball and the slats of the bench, as triangles. */
import { newMesh, sheet, type Mesh, type Work } from "./mesh";
import { CARD } from "./paper.glsl";
import type { V3 } from "./solid";
import { BOX, LID } from "./sorts";

const TAU = Math.PI * 2;

/** Once round a rectangle with small round corners, 0 to 1: place, and the way out. */
function round(hx: number, hz: number, r: number, t: number): readonly [x: number, z: number, nx: number, nz: number] {
  const [a, b] = [2 * (hx - r), 2 * (hz - r)];
  const c = (Math.PI / 2) * r;
  let l = (((t % 1) + 1) % 1) * (2 * a + 2 * b + 4 * c);
  // Side, corner, side, corner: always turning the same way.
  const sides = [[a, -1, 0, 0, 1], [b, 0, -1, 1, 0], [a, 1, 0, 0, -1], [b, 0, 1, -1, 0]] as const;
  const corners = [[hx - r, hz - r], [hx - r, -(hz - r)], [-(hx - r), -(hz - r)], [-(hx - r), hz - r]] as const;
  for (let i = 0; i < 4; i++) {
    const [length, , , nx, nz] = sides[i];
    const [cx, cz] = corners[i];
    // From the corner before to this one.
    const [px, pz] = corners[(i + 3) % 4];
    if (l < length) {
      const u = l / length;
      return [px + (cx - px) * u + nx * r, pz + (cz - pz) * u + nz * r, nx, nz];
    }
    l -= length;
    if (l < c) {
      const t1 = (l / c) * (Math.PI / 2);
      const [, , , mx, mz] = sides[(i + 1) % 4];
      const [x, z] = [nx * Math.cos(t1) + mx * Math.sin(t1), nz * Math.cos(t1) + mz * Math.sin(t1)];
      return [cx + x * r, cz + z * r, x, z];
    }
    l -= c;
  }
  return round(hx, hz, r, 0);
}

/** Even steps over the 72 columns, but eight of every eighteen in the corner: else it would be cut off, not round. */
function towardsCorners(hx: number, hz: number, r: number, u: number): number {
  const [a, b, c] = [2 * (hx - r), 2 * (hz - r), (Math.PI / 2) * r];
  const lengths = [a, c, b, c, a, c, b, c];
  let [left, l] = [u * 72, 0];
  for (let i = 0; i < 8; i++) {
    const many = i % 2 ? 8 : 10;
    if (left <= many) return (l + (lengths[i] * left) / many) / (2 * a + 2 * b + 4 * c);
    left -= many;
    l += lengths[i];
  }
  return 1;
}

/** Card bent round a rectangle: `profile(v)` gives how far out and how high. */
function* wall(mesh: Mesh, hx: number, hz: number, stuff: number, flip: boolean, along: number, profile: (v: number) => readonly [out: number, y: number]): Work {
  yield* sheet(mesh, 72, along, stuff, flip, (u, v) => {
    const [out, y] = profile(v);
    const [x, z, nx, nz] = round(hx, hz, 0.075, towardsCorners(hx, hz, 0.075, u));
    return [x + nx * out, y, z + nz * out];
  }, (u, v) => [towardsCorners(hx, hz, 0.075, u), v]);
}
function* plate(mesh: Mesh, hx: number, hz: number, y: number, stuff: number, up: boolean): Work {
  yield* sheet(mesh, 2, 2, stuff, up, (u, v) => [(u * 2 - 1) * hx, y, (v * 2 - 1) * hz]);
}

export function* boxMesh(): Work<Mesh> {
  const m = newMesh();
  const { x, z, wall: h, card } = BOX;
  yield* wall(m, x, z, CARD.wall, false, 3, (v) => [card, v * (h - card / 2)]);
  yield* wall(m, x, z, CARD.wall, false, 6, (v) => [card / 2 + (card / 2) * Math.cos(v * Math.PI), h - card / 2 + (card / 2) * Math.sin(v * Math.PI)]);
  yield* wall(m, x, z, CARD.lining, true, 3, (v) => [0, BOX.floor + v * (h - card / 2 - BOX.floor)]);
  yield* plate(m, x, z, BOX.floor, CARD.floor, true);
  return m;
}

/** Where the bands cross on the lid. */
const KNOT = { x: -0.75, z: 0.2 } as const;
const BAND = 0.5;

/** The way of a band over the lid, from one rim to the other: place along, height. */
function over(half: number, lift: number, t: number): readonly [along: number, y: number] {
  const [side, r] = [LID.deep - 0.05, 0.05 + lift];
  const lengths = [side, (Math.PI / 2) * r, 2 * (half - 0.05), (Math.PI / 2) * r, side];
  let l = t * lengths.reduce((a, b) => a + b, 0);
  if (l < lengths[0]) return [-half - lift, l];
  l -= lengths[0];
  if (l < lengths[1]) return [-(half - 0.05) - r * Math.cos(l / r), side + r * Math.sin(l / r)];
  l -= lengths[1];
  if (l < lengths[2]) return [-(half - 0.05) + l, LID.deep + lift];
  l -= lengths[2];
  if (l < lengths[3]) return [half - 0.05 + r * Math.sin(l / r), side + r * Math.cos(l / r)];
  l -= lengths[3];
  return [half + lift, side - l];
}

const turned = (p: V3, yaw: number): V3 => [p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw), p[1], -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)];

/** One loop of the bow: out of the knot, up, over and back, gathered at the knot. */
function* loop(m: Mesh, yaw: number, long: number, high: number, tilt: number, seed: number): Work {
  yield* sheet(m, 14, 44, CARD.bow, false, (u, v) => {
    const a = v * TAU;
    const out = (1 - Math.cos(a)) / 2;
    // Shut at the knot, round at the far end.
    const open = Math.sin((Math.PI / 2) * Math.min(1, out * 1.6)) ** 0.9;
    const w = (u - 0.5) * BAND * (0.36 + 0.64 * Math.min(1, out * 1.5) ** 0.7);
    // Folds that run out of the knot and die away.
    const fold = 0.035 * Math.sin(u * 15 + seed) * (1 - out) ** 1.6 + 0.018 * Math.sin(u * 6 + v * 5 + seed) * open;
    const x = 0.05 + long * out;
    const y = high * (0.12 * Math.sin(Math.PI * out) + Math.sin(a) * 0.46 * open) + fold;
    // The ribbon stands half on its edge there, so that one looks into the loop.
    const [c, k] = [Math.cos(tilt * Math.min(1, out * 2.2)), Math.sin(tilt * Math.min(1, out * 2.2))];
    const p: V3 = [x - 0.10 * w * out, 0.05 + BAND * 0.5 * Math.abs(k) + 0.1 * (1 - out) + 0.5 * Math.abs(y) * c + w * k + 0.10 * out, -y * (0.55 + 0.45 * k) + w * c];
    const q = turned(p, yaw);
    return [KNOT.x + q[0], LID.deep + 0.02 + q[1], KNOT.z + q[2]];
  });
}
/** A tail: falls from the knot, waves over the lid, ends in a swallow's tail. */
function* tail(m: Mesh, yaw: number, long: number, seed: number): Work {
  yield* sheet(m, 10, 40, CARD.bow, true, (u, v) => {
    const cut = 1 - 0.13 * (1 - Math.abs(2 * u - 1));
    const s = v * cut;
    const w = (u - 0.5) * BAND * (0.42 + 0.58 * Math.min(1, s * 4));
    const x = 0.04 + s * long;
    const y = 0.02 + 0.13 * Math.exp(-s * 7) + 0.055 * (1 + Math.sin(s * 8.5 + seed)) * Math.min(1, s * 3) + 0.03 * Math.sin(u * 5 + s * 6 + seed) * s;
    const side = 0.16 * Math.sin(s * 3 + seed) * s;
    const q = turned([x, y, w + side], yaw);
    return [KNOT.x + q[0], LID.deep + 0.02 + q[1], KNOT.z + q[2]];
  });
}

/** Its rim at y = 0, its top at `LID.deep`. */
export function* lidMesh(): Work<Mesh> {
  const m = newMesh();
  const { x, z, deep } = LID;
  const r = 0.05;
  yield* wall(m, x, z, CARD.lid, false, 4, (v) => [0, v * (deep - r)]);
  yield* wall(m, x, z, CARD.lid, false, 6, (v) => [-r + r * Math.cos((v * Math.PI) / 2), deep - r + r * Math.sin((v * Math.PI) / 2)]);
  yield* plate(m, x - 0.045, z - 0.045, deep, CARD.lid, true);
  yield* wall(m, x - 0.05, z - 0.05, CARD.under, true, 3, (v) => [0, v * (deep - 0.03)]);
  yield* plate(m, x - 0.05, z - 0.05, deep - 0.03, CARD.under, false);
  const lift = (u: number, k: number) => k + 0.012 * (1 - (2 * u - 1) ** 4);
  yield* sheet(m, 8, 60, CARD.band, false, (u, v) => {
    const [s, y] = over(z, lift(u, 0.004), v);
    return [KNOT.x + (u - 0.5) * BAND, y, -s];
  });
  yield* sheet(m, 8, 60, CARD.band, false, (u, v) => {
    const [s, y] = over(x, lift(u, 0.008 + 0.014 * Math.exp(-(((v - 0.42) / 0.05) ** 2))), v);
    return [s, y, KNOT.z + (u - 0.5) * BAND];
  });
  yield* loop(m, 0.30, 1.06, 0.80, 0.85, 0.4);
  yield* loop(m, Math.PI - 0.38, 0.98, 0.74, 0.8, 2.1);
  yield* tail(m, -0.95, 1.2, 0.3);
  yield* tail(m, Math.PI + 0.85, 1.05, 1.9);
  // The knot: one turn of satin pulled tight.
  yield* sheet(m, 14, 22, CARD.bow, true, (u, v) => {
    const a = v * TAU;
    const w = (u - 0.5) * 0.27 * (1 - 0.12 * Math.cos(a));
    const k = 1 + 0.10 * Math.sin(u * 16 + 1) + 0.25 * (1 - (2 * u - 1) ** 2);
    const q = turned([w, 0.13 + Math.sin(a) * 0.115 * k, Math.cos(a) * 0.15 * k], 0.1);
    return [KNOT.x + q[0], LID.deep + 0.02 + q[1], KNOT.z + q[2]];
  });
  return m;
}

export const BALL = 0.27;
export function* ballMesh(): Work<Mesh> {
  const m = newMesh();
  yield* sheet(m, 40, 20, CARD.ball, false, (u, v) => {
    const [a, b] = [u * TAU, (0.5 - v) * Math.PI];
    return [Math.cos(a) * Math.cos(b) * BALL, Math.sin(b) * BALL, Math.sin(a) * Math.cos(b) * BALL];
  });
  return m;
}

/** One slat is so deep, with such a gap; there are so many, the first at the back edge (z = 0), all ending at x = 0. */
export const SLAT = { deep: 1.5, gap: 0.12, high: 0.34, many: 5, long: 16 } as const;
export function* benchMesh(): Work<Mesh> {
  const m = newMesh();
  const r = 0.07;
  for (let i = 0; i < SLAT.many; i++) {
    const back = i * (SLAT.deep + SLAT.gap);
    const across = (v: number): readonly [z: number, y: number, own: number] => {
      const lengths = [SLAT.high - r, (Math.PI / 2) * r, SLAT.deep - 2 * r, (Math.PI / 2) * r, SLAT.high - r];
      let l = v * lengths.reduce((a, b) => a + b, 0);
      if (l < lengths[0]) return [0, -SLAT.high + l, 0];
      l -= lengths[0];
      if (l < lengths[1]) return [r - r * Math.cos(l / r), -r + r * Math.sin(l / r), 0];
      l -= lengths[1];
      if (l < lengths[2]) return [r + l, 0, 0];
      l -= lengths[2];
      if (l < lengths[3]) return [SLAT.deep - r + r * Math.sin(l / r), -r + r * Math.cos(l / r), 0];
      l -= lengths[3];
      return [SLAT.deep, -r - l, 0];
    };
    const end = 0.05 * Math.sin(i * 2.7);
    // Along it, and round its sawn end.
    yield* sheet(m, 40, 26, i, true, (u, v) => {
      const [z, y] = across(v);
      const t = Math.max(0, (u - 0.8) / 0.2);
      const x = end - (u < 0.8 ? r + (1 - u / 0.8) * SLAT.long : r * (1 - Math.sin((t * Math.PI) / 2)));
      const inwards = u < 0.8 ? 0 : r * (1 - Math.cos((t * Math.PI) / 2));
      return [x, y - (y > -r ? inwards : 0), back + z + Math.sign(SLAT.deep / 2 - z) * (z < r || z > SLAT.deep - r ? inwards : 0)];
    }, (_u, v) => [0, across(v)[0] - SLAT.deep / 2]);
    yield* sheet(m, 1, 12, i, true, (u, v) => {
      const [z, y] = [r + v * (SLAT.deep - 2 * r), -r - u * (SLAT.high - r)];
      return [end, y, back + z];
    }, (_u, v) => [0, v * SLAT.deep - SLAT.deep / 2]);
  }
  return m;
}
