/** The movement itself, part by part: wheels, pinions, barrel and spring, escapement, balance, bars, jewels, screws. */
import { R, type Arrangement } from "./layout";
import { finger, MAT, Mesh, type Level, type Mat, type Vec2 } from "./mesh";
import { pinionGear, wheelGear, type Gear } from "./teeth";
import { ESCAPE, TAU, TEETH } from "./train";

export const PART = {
  plate: 0, barrel: 1, spring: 2, ratchet: 3, bridge: 4, centre: 5, third: 6, escape: 7, lever: 8, balance: 9, hair: 10, cock: 11,
  thirdCock: 12, escapeCock: 13, leverCock: 14, hour: 15, far: 16, longHand: 17, shortHand: 18, click: 19, hourCock: 20, screws: 21,
} as const;
/** Where each screw sits. The first one is the last to go back in. */
export const SCREW_AT = ["balance", "bridge", "third", "escape", "lever", "hour", "click"] as const;
export const PART_COUNT = PART.screws + SCREW_AT.length;

/** Heights over the plate (works units): what turns above what. */
export const Z = {
  plate: [-13, -5], flange: [2, 9], drum: 24, centre: [27, 32], bridge: [37, 43], ratchet: [45, 50], third: [40, 45], thirdCock: [49, 54],
  escape: [56, 60], lever: [61, 65], leverCock: [68, 71.5], escapeCock: [66, 71], balance: [76, 83], hair: [86, 90], cock: [94, 101],
  hour: [2, 8], far: [14, 19], hourCock: [23, 28],
} as const;

export const GEARS = {
  barrel: wheelGear(TEETH.barrel, R.barrel, R.leaf1),
  leaf1: pinionGear(TEETH.leaf, R.leaf1, R.barrel),
  hour: wheelGear(TEETH.hour, R.hour, R.leaf1),
  centre: wheelGear(TEETH.centre, R.centre, R.leaf2),
  leaf2: pinionGear(TEETH.leaf, R.leaf2, R.centre),
  third: wheelGear(TEETH.third, R.third, R.leaf2),
  farLeaf: pinionGear(TEETH.farLeaf, R.farLeaf, R.far),
  far: wheelGear(TEETH.far, R.far, R.farLeaf),
};

/** Where the pawl turns and where it touches the ratchet wheel, seen from the barrel's arbor. */
export function pawlAt(a: Arrangement): { pivot: Vec2; tip: Vec2; angle: number } {
  const [bx, by] = a.at.barrel;
  const dir = Math.atan2(a.feet.bridge[1] - by, a.feet.bridge[0] - bx);
  const at = (r: number, t: number): Vec2 => [r * Math.cos(t), r * Math.sin(t)];
  return { pivot: at(76, dir), tip: at(R.ratchet * 0.88, dir - 0.5), angle: dir - 0.5 };
}

function wheel(m: Mesh, g: Gear, z: readonly [number, number], rim: number, hub: number, arms: number, arm: number, turn = 0.2): void {
  const inner = g.root - rim;
  m.teeth(g.teeth, g.levels, inner + 0.9, z[0], z[1], 0.75, MAT.turned, MAT.flank, MAT.bevel);
  m.lathe([[inner, z[0], 0.3], [inner, z[1] - 0.9, 0.8], [inner + 0.9, z[1]]], [MAT.flank, MAT.bevel], 96);
  for (let i = 0; i < arms; i++) {
    const t = turn + (i / arms) * TAU;
    const path: [number, number, number][] = [];
    for (let k = 0; k <= 16; k++) {
      const s = k / 16;
      const r = hub - 1 + (inner + 1.6 - hub) * (0.5 - 0.5 * Math.cos(s * Math.PI));
      // Slimmer outwards, with the round corners a file leaves at both ends.
      const [a, b] = [r - hub, inner - r];
      const f = 7.5;
      const corner = (d: number) => (d < f ? f - Math.sqrt(Math.max(0, f * f - (f - Math.max(0, d)) ** 2)) : 0);
      path.push([r * Math.cos(t), r * Math.sin(t), arm * (1.12 - 0.3 * s) + corner(a) * 0.7 + corner(b)]);
    }
    m.bar(path, z[0], z[1], 0.9, MAT.turned, MAT.flank, MAT.bevel);
  }
  m.lathe([[3, z[1] + 1.6], [hub - 1.2, z[1] + 1.6], [hub, z[1] + 0.4], [hub, z[0] - 1]], [MAT.turned, MAT.bevel, MAT.flank], 40);
}

function pinion(m: Mesh, g: Gear, z: readonly [number, number]): void {
  m.teeth(g.teeth, g.levels, 4, z[0], z[1], 0.6, MAT.steel, MAT.bright, MAT.bright);
}

function arbor(m: Mesh, from: number, to: number, r = 4.2): void {
  m.lathe([[0, to], [1.7, to], [1.7, to - 5], [r, to - 6], [r, from]], [MAT.bright, MAT.bright, MAT.steel, MAT.steel], 18);
}

/** A ruby pressed into a gold ring, with the shaft's end in its hole. */
function jewel(m: Mesh, at: Vec2, z: number, r: number): void {
  m.hub = at;
  m.unit = 1;
  m.lathe([[r - 0.2, z + 0.2, 0.4], [r + 0.9, z + 1.1], [r + 2.9, z + 1.1], [r + 3.9, z + 0.1, 0.5]], [MAT.bevel, MAT.gilt, MAT.bevel], 40, at);
  m.unit = r;
  m.lathe([[0, z + 0.5], [r, z + 0.4]], MAT.ruby, 32, at);
  m.hub = [0, 0];
  m.unit = 1;
}

function bar(m: Mesh, from: Vec2, to: Vec2, foot: number, eye: number, waist: number, z: readonly [number, number], bow = 0, face: Mat = MAT.brushed): void {
  m.bar(finger(from, to, foot, eye, waist, bow), z[0], z[1], 1.25, face, MAT.flank, MAT.bevel);
}

function post(m: Mesh, at: Vec2, to: number, r = 8): void {
  m.lathe([[r * 0.72, to], [r * 0.72, to - 3], [r * 0.5, to - 5], [r * 0.5, 4], [r, 1], [r, Z.plate[1]]], [MAT.bevel, MAT.flank, MAT.flank, MAT.bevel, MAT.flank], 20, at);
}

/** Everything, in the order it lies under the light: the topmost first (hidden surfaces are then never shaded). Stops between parts. */
export function* buildParts(a: Arrangement): Generator<void, Mesh, void> {
  const m = new Mesh();
  const { at, feet } = a;
  const D = Math.PI / 180;

  m.part = PART.cock;
  bar(m, feet.balance, at.balance, 21, 15, 12, Z.cock, 7);
  jewel(m, at.balance, Z.cock[1], 6.2);
  yield;

  m.part = PART.hair;
  m.ribbon(330, Z.hair[0], Z.hair[1], MAT.hair);
  m.part = PART.balance;
  {
    const [z0, z1] = Z.balance;
    const r = R.balance;
    m.lathe([[r - 7, z0, 0.4], [r - 7, z1 - 0.9], [r - 6.1, z1], [r - 0.9, z1], [r, z1 - 0.9], [r, z0, 0.4], [r - 7, z0, 0.4]], [MAT.gilt, MAT.bevel, MAT.turned, MAT.bevel, MAT.gilt, MAT.turned], 84);
    for (let i = 0; i < 3; i++) {
      const t = i * (TAU / 3) + 0.4;
      m.bar(Array.from({ length: 9 }, (_, k): [number, number, number] => {
        const q = 7 + ((r - 12) * k) / 8;
        return [q * Math.cos(t), q * Math.sin(t), 3.3 + 2.4 * (1 - k / 8) ** 3 + 2.6 * (k / 8) ** 9];
      }), z0 + 1, z1 - 1, 0.8, MAT.turned, MAT.flank, MAT.bevel);
    }
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * TAU + 0.05;
      const p = (q: number): [number, number, number] => [q * Math.cos(t), q * Math.sin(t), (z0 + z1) / 2];
      m.pin(p(r - 1), p(r + 4.6), 2.5, 2.5, MAT.gilt, 9);
    }
    m.lathe([[3, z1 + 3], [6.5, z1 + 3], [8.4, z1 + 1.5], [8.4, z0 - 1]], [MAT.bright, MAT.bevel, MAT.steel], 30);
    arbor(m, z0 - 14, Z.cock[0] + 2, 2.8);
    m.lathe([[3, 72], [16.4, 72], [17, 71.4], [17, 69.4], [3, 69.4]], [MAT.steel, MAT.bright], 34);
    // The roller's pin points at the lever when the balance is at rest.
    const back = (a.dirs.balance + 180) * D;
    m.pin([R.roller * Math.cos(back), R.roller * Math.sin(back), 70], [R.roller * Math.cos(back), R.roller * Math.sin(back), 60.5], 1.9, 1.9, MAT.ruby, 8);
  }
  yield;

  for (const [part, foot, eye, z, r, w] of [
    [PART.escapeCock, feet.escape, at.escape, Z.escapeCock, 5, 7.4],
    [PART.leverCock, feet.lever, at.lever, Z.leverCock, 3.6, 5.5],
    [PART.thirdCock, feet.third, at.third, Z.thirdCock, 5.4, 8.5],
    [PART.hourCock, feet.hour, at.hour, Z.hourCock, 6, 9.5],
  ] as const) {
    m.part = part;
    bar(m, foot, eye, w * 1.75, r + 6.4, w, z, w * 0.9);
    if (part === PART.hourCock) {
      bar(m, feet.far, at.far, 17, 12.5, 9.5, z, -9);
      jewel(m, at.far, z[1], 6);
    }
    if (part !== PART.thirdCock && part !== PART.hourCock) jewel(m, eye, z[1], r);
  }
  yield;

  m.part = PART.lever;
  {
    const from = Math.atan2(at.lever[1] - at.escape[1], at.lever[0] - at.escape[0]);
    const [z0, z1] = Z.lever;
    /** A point by the escape wheel (share of its radius, angle from the line to the lever), seen from the lever's arbor. */
    const by = (r: number, b: number): Vec2 => [at.escape[0] + R.escape * r * Math.cos(from + b) - at.lever[0], at.escape[1] + R.escape * r * Math.sin(from + b) - at.lever[1]];
    for (const [mid, lock] of [[ESCAPE.entry, -1], [ESCAPE.exit, -1]] as const) {
      const s = ESCAPE.stone;
      const up = 1.24;
      // The stone: straight sides, its end cut at a slant.
      const corners: Vec2[] = [by(ESCAPE.lockAt, mid + s * lock), by(ESCAPE.liftAt, mid - s * lock), by(up, mid - s * lock * 0.8), by(up, mid + s * lock * 0.8)];
      const [z2, z3] = [Z.escape[0] - 1.5, Z.lever[1] + 1];
      const cx = corners.reduce((n, p) => n + p[0] / 4, 0);
      const cy = corners.reduce((n, p) => n + p[1] / 4, 0);
      m.hub = [cx, cy];
      m.unit = 9;
      const topIds = corners.map((p) => m.vertex(p[0], p[1], z3, 0, 0, 1, MAT.ruby));
      m.quad(topIds[0], topIds[1], topIds[2], topIds[3]);
      corners.forEach((p, i) => {
        const q = corners[(i + 1) % 4];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [nx, ny] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
        m.quad(...([[p, z2], [q, z2], [q, z3], [p, z3]] as const).map(([v, z]) => m.vertex(v[0], v[1], z, nx, ny, 0, MAT.ruby)) as [number, number, number, number]);
      });
      m.hub = [0, 0];
      m.unit = 1;
      // The arm that holds it.
      const hold = by(up - 0.03, mid);
      m.bar(finger([0, 0], hold, 7.5, 6.2, 4.2, Math.sign(mid) * -5, 26), z0, z1, 0.9, MAT.steel, MAT.steel, MAT.bright);
    }
    const t = a.dirs.balance * D;
    const [ux, uy] = [Math.cos(t), Math.sin(t)];
    const q = (s: number, w: number): [number, number] => [ux * s - uy * w, uy * s + ux * w];
    const neck = R.fork - 11;
    m.bar(Array.from({ length: 12 }, (_, i): [number, number, number] => [...q((neck * i) / 11, 0), 4.6 - 1.9 * Math.sin((i / 11) * Math.PI) + (i === 11 ? 1.5 : 0)]), z0, z1, 0.8, MAT.steel, MAT.steel, MAT.bright);
    for (const side of [1, -1]) {
      m.bar([[0, 4.4], [0.35, 4.4], [0.7, 3.9], [1, 3.6]].map(([s, w], i): [number, number, number] => [...q(neck - 2.5 + 16 * s, side * w), i === 3 ? 1 : 1.9]), z0, z1, 0.6, MAT.steel, MAT.steel, MAT.bright);
    }
    arbor(m, Z.plate[1], Z.leverCock[1], 3);
  }
  yield;

  m.part = PART.escape;
  {
    const levels: Level[] = [];
    for (let i = 0; i <= 7; i++) {
      const s = i / 7;
      const r = R.escape * (ESCAPE.root + (1 - ESCAPE.root) * s);
      // Undercut in front, a long hollow back.
      levels.push({ r, b: -8 * D * (1 - s), a: (2.2 + 15.5 * (1 - s) ** 2.1) * D, clean: Math.min(1, 0.1 + s * 1.5) });
    }
    const inner = R.escape * ESCAPE.root - 6.5;
    m.teeth(TEETH.escape, levels, inner + 0.8, Z.escape[0], Z.escape[1], 0.6, MAT.turned, MAT.flank, MAT.bevel);
    m.lathe([[inner, Z.escape[0], 0.3], [inner, Z.escape[1] - 0.8], [inner + 0.8, Z.escape[1]]], [MAT.flank, MAT.bevel], 60);
    for (let i = 0; i < 4; i++) {
      const t = i * (TAU / 4) + 0.3;
      m.bar([0, 0.15, 0.4, 0.7, 0.9, 1].map((s): [number, number, number] => {
        const r = 8 + (inner - 7) * s;
        return [r * Math.cos(t), r * Math.sin(t), 2.7 + 2 * (1 - s) ** 4 + 1.8 * s ** 8];
      }), Z.escape[0], Z.escape[1], 0.7, MAT.turned, MAT.flank, MAT.bevel);
    }
    m.lathe([[3, Z.escape[1] + 1.5], [9, Z.escape[1] + 1.5], [10, Z.escape[1]], [10, Z.escape[0] - 1]], [MAT.turned, MAT.bevel, MAT.flank], 32);
    pinion(m, GEARS.leaf2, [37, 50]);
    arbor(m, Z.plate[1], Z.escapeCock[1]);
  }
  yield;

  // On the two arbors that run clockwise.
  m.part = PART.longHand;
  hand(m, 92, 3.6, 8.5, 30);
  m.part = PART.shortHand;
  hand(m, 41, 2.7, 6.4, 56.4);
  yield;

  m.part = PART.ratchet;
  {
    const pitch = TAU / TEETH.ratchet;
    const levels: Level[] = [0, 0.3, 0.65, 1].map((s) => ({ r: R.ratchet * (0.86 + 0.14 * s), b: 0, a: pitch * (0.9 - 0.84 * s), clean: 0.15 + 0.85 * s }));
    m.teeth(TEETH.ratchet, levels, 14, Z.ratchet[0], Z.ratchet[1], 0.7, MAT.steel, MAT.bright, MAT.bright);
    m.unit = 13;
    m.lathe([[0, Z.ratchet[1] + 4], [11.6, Z.ratchet[1] + 4], [13, Z.ratchet[1] + 2.8], [13, Z.ratchet[1] - 1]], MAT.screw, 36);
    m.unit = 1;
    m.lathe([[R.barrel * 0.19, 22], [R.barrel * 0.19, 2]], MAT.bright, 30);
    m.lathe([[4, 22], [R.barrel * 0.19, 22]], MAT.steel, 30);
    m.lathe([[7, 45], [7, 20]], MAT.steel, 20);
    m.part = PART.click;
    const { pivot, tip } = pawlAt(a);
    m.bar(finger([0, 0], [tip[0] - pivot[0], tip[1] - pivot[1]], 7.6, 2.6, 4.6, 3, 24), Z.ratchet[0], Z.ratchet[1], 0.8, MAT.steel, MAT.steel, MAT.bright);
  }
  yield;

  m.part = PART.bridge;
  bar(m, feet.bridge, at.barrel, 19, 27, 13, Z.bridge);
  bar(m, at.centre, at.barrel, 15, 27, 11.5, Z.bridge, -6);
  jewel(m, at.centre, Z.bridge[1], 6);
  yield;

  m.part = PART.third;
  wheel(m, GEARS.third, Z.third, 7.5, 12, 4, 3.9);
  pinion(m, GEARS.leaf2, [22, 36]);
  arbor(m, Z.plate[1], 57);
  yield;
  m.part = PART.centre;
  wheel(m, GEARS.centre, Z.centre, 8, 14, 5, 4.3, 0.1);
  pinion(m, GEARS.leaf1, [0, 24]);
  arbor(m, Z.plate[1], Z.bridge[1]);
  yield;

  m.part = PART.spring;
  m.ribbon(640, 4, 21.5, MAT.spring);
  m.part = PART.barrel;
  {
    const r = R.barrel;
    m.teeth(TEETH.barrel, GEARS.barrel.levels, r * 0.87, Z.flange[0], Z.flange[1], 0.75, MAT.turned, MAT.flank, MAT.bevel);
    const [i, o] = [r * 0.84, r * 0.885];
    m.lathe([[i, 2, 0.05], [i, Z.drum - 0.9, 0.8], [i + 0.9, Z.drum], [o - 0.9, Z.drum], [o, Z.drum - 0.9], [o, Z.flange[1], 0.25]], [MAT.flank, MAT.bevel, MAT.gilt, MAT.bevel, MAT.flank], 110);
    m.lathe([[6, 2.6], [i, 2.6]], MAT.plate, 60);
    m.lathe([[i, 0], [6, 0]], MAT.turned, 60);
  }
  yield;

  m.part = PART.far;
  wheel(m, GEARS.far, Z.far, 9, 15, 5, 4.6, 0.5);
  arbor(m, Z.plate[1], Z.hourCock[1]);
  yield;
  m.part = PART.hour;
  wheel(m, GEARS.hour, Z.hour, 11, 20, 6, 5.6, 0.3);
  pinion(m, GEARS.farLeaf, [10, 21]);
  arbor(m, Z.plate[1], Z.hourCock[1]);
  yield;

  SCREW_AT.forEach((_, i) => {
    m.part = PART.screws + i;
    const r = i === 0 ? 8.4 : i === 4 ? 5 : i === 6 ? 5.4 : 7.4;
    m.unit = r;
    m.lathe([[0, 3], [r - 1.1, 3], [r, 1.9], [r, 0]], MAT.screw, 28);
    m.unit = 1;
    m.lathe([[r * 0.45, 0], [r * 0.45, -26]], MAT.steel, 12);
  });

  m.part = PART.plate;
  const spine: [Vec2, Vec2, number][] = [
    [at.hour, at.centre, 9], [at.centre, at.barrel, -14], [at.centre, at.third, 12], [at.third, at.escape, -10], [at.escape, at.lever, 6], [at.lever, at.balance, -5],
    [at.far, at.hour, -12], [at.barrel, feet.bridge, 0], [at.third, feet.third, 8], [at.balance, feet.balance, 8], [at.escape, feet.escape, 6], [at.lever, feet.lever, 0], [at.hour, feet.hour, 0],
    [[at.far[0] * 1.02 - 210, at.far[1] + 60], at.far, 24],
  ];
  for (const [p, q, bow] of spine) bar(m, p, q, 22, 22, 11, Z.plate, bow, MAT.plate);
  for (const [k, z] of [["bridge", Z.bridge], ["third", Z.thirdCock], ["escape", Z.escapeCock], ["lever", Z.leverCock], ["balance", Z.cock], ["hour", Z.hourCock]] as const) post(m, feet[k], z[0], k === "lever" ? 6 : 9);
  yield;
  return m;
}

/** A blued hand with an open drop near its end. */
function hand(m: Mesh, length: number, w: number, hub: number, z: number): void {
  const tail = -length * 0.24;
  const path: [number, number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const s = tail + ((length - tail) * i) / 26;
    const t = s / length;
    const leaf = t > 0.52 && t < 0.86 ? Math.sin(((t - 0.52) / 0.34) * Math.PI) * w * 1.25 : 0;
    const taper = t < 0 ? w * (0.75 + 1.1 * Math.min(1, -t / 0.2)) : w * (0.78 - 0.5 * t);
    path.push([0, s, i === 26 ? 0 : Math.max(0.55, taper + leaf)]);
  }
  m.bar(path, z, z + 2, 0.9, MAT.blued, MAT.blued, MAT.blued);
  m.lathe([[0, z + 4], [hub * 0.5, z + 4], [hub * 0.6, z + 2.6], [hub, z + 2.6], [hub, z - 0.4]], [MAT.bright, MAT.bright, MAT.blued, MAT.blued], 28);
}
