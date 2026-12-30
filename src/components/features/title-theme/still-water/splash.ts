/**
 * The splash (pure). It is a moment: every drop has its place in it, the speed it had when time stopped, and nothing else.
 * So time can run on from here and back again, and the water always comes to hang exactly as it hung before.
 */
import { clamp, type Rect } from "../kit/geometry";
import { between, createRng, type Rng } from "../kit/rng";

/** Pieces of water the shader can draw, and how many of them are kept for what the hand throws. */
export const MOST = 120;
export const THROWN = 26;
/** Units per second squared. One unit = one css px while the title is 499 px wide. */
const FALL = 1500;
/** The eye is this far away, units. */
const FAR = 980;

export interface Bead {
  /** Where it hangs; z towards us. */
  x: number;
  y: number;
  z: number;
  r: number;
  /** Its speed when time stopped. */
  vx: number;
  vy: number;
  /** How far a hand has pushed it, and how fast it still goes. */
  ox: number;
  oy: number;
  ux: number;
  uy: number;
}

/** 0 the sheet and its fingers, 1 a loose round drop, 2 a hole torn in the sheet. */
export type Kind = 0 | 1 | 2;

/** Water between two beads (the same one twice = a drop). */
export interface Strand {
  a: number;
  b: number;
  long: number;
  kind: Kind;
}

export interface Splash {
  beads: Bead[];
  strands: Strand[];
}

/** Two radii and what it is in two numbers: a phone's shader takes 224 vectors at the least, and all must fit. `what`: 0..1 how round a drop, 2 a hole, 3 a drop before the letters. */
export const pack = (r: number, r1: number, what: number): [number, number] => [r, Math.floor(r1 * 64) + what / 4];

const bead = (x: number, y: number, z: number, r: number, vx: number, vy: number): Bead => ({ x, y, z, r, vx, vy, ox: 0, oy: 0, ux: 0, uy: 0 });

type Way = readonly (readonly [number, number, number])[];
/** The middle of the broad sheet, thrown from beside him over the title: x, y, half its width. */
const SHEET: Way = [[704, 292, 10], [692, 226, 25], [668, 150, 41], [632, 68, 52], [570, -8, 56], [486, -56, 52], [396, -78, 45], [308, -84, 39], [226, -80, 34], [160, -66, 27]];
const SHEET_PHONE: Way = [[590, -150, 11], [588, -88, 27], [566, -18, 40], [512, 8, 36], [424, -14, 27], [320, -18, 24], [214, -18, 24], [104, -12, 27], [8, 6, 34], [-46, -34, 31], [-74, -84, 19]];
/** Round fingers of the crown: where along the sheet, which edge (1 = the outer), how long, how far they lean with the throw. */
const CROWN: readonly (readonly [number, 1 | -1, number, number])[] = [[0.12, 1, 26, -0.4], [0.215, 1, 40, 0], [0.3, 1, 30, 0.3], [0.385, 1, 46, 0.35], [0.475, 1, 30, 0.7], [0.57, 1, 34, 1.2], [0.69, 1, 28, 1.4], [0.82, 1, 32, 1.4], [0.97, 1, 40, 2.2], [0.99, -1, 34, 2.6], [0.87, -1, 24, 0.8], [0.74, -1, 17, 0.6], [0.6, -1, 21, 0.5]];
const CROWN_PHONE: typeof CROWN = [[0.03, 1, 30, -1.6], [0.1, -1, 26, -0.6], [0.14, 1, 30, -0.3], [0.86, 1, 26, 0.4], [0.93, 1, 34, 0.7], [0.97, -1, 24, 0.9], [0.995, 1, 34, 2.6]];
/** Torn holes: along, across (-1..1), how big. */
const HOLES: readonly (readonly [number, number, number])[] = [[0.29, -0.42, 9], [0.46, -0.45, 7], [0.72, 0.15, 8]];

/** Catmull-Rom through the points; t 0..1. */
function along(points: readonly (readonly [number, number, number])[], t: number): [number, number, number] {
  const f = clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const k = f - i;
  const p = (j: number) => points[clamp(j, 0, points.length - 1)];
  return [0, 1, 2].map((c) => {
    const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]];
    return 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - e) * k * k + (3 * b - a - 3 * d + e) * k * k * k);
  }) as [number, number, number];
}

/** `above`: units over the title, the sheet bows as high as they allow. `free(x, y, r)`: may water of this size hang there (units from the title's top left)? */
export function makeSplash(phone: boolean, whole: boolean, above: number, free: (x: number, y: number, r: number) => boolean): Splash {
  const rng: Rng = createRng(20140523);
  const beads: Bead[] = [];
  const strands: Strand[] = [];
  const most = MOST - THROWN;
  const add = (b: Bead) => beads.push(b) - 1;
  const join = (a: number, b: number, kind: Kind = 0) => {
    const [p, q] = [beads[a], beads[b]];
    if (strands.length < most) strands.push({ a, b, long: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), kind });
  };
  const drop = (b: Bead) => {
    const i = add(b);
    join(i, i, 1);
  };
  const low = phone ? 1 : clamp((above - 6) / 138, 0.3, 1);
  const way: Way = phone ? SHEET_PHONE : SHEET.map(([x, y, r]) => [x, y < 0 ? y * low : y, r * (0.5 + 0.5 * low)] as const);
  const deep = (t: number) => 60 * Math.sin(t * 5.2 + 0.6);
  /** Place, half width, and the way the water flies there. */
  const flow = (t: number) => {
    const [x, y, r] = along(way, t);
    const [[x0, y0], [x1, y1]] = [along(way, t - 0.015), along(way, t + 0.015)];
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    return { x, y, r, tx: (x1 - x0) / long, ty: (y1 - y0) / long };
  };

  if (whole) {
    let last = -1;
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const { x, y, r, tx, ty } = flow(i / n);
      const at = add(bead(x, y, deep(i / n), r * [1, 0.86, 1.12, 0.9, 1.14, 0.88, 1.08, 0.84, 1.16, 0.82, 1.1, 0.9][i], tx * 210 + between(rng, -50, 50), ty * 170 + between(rng, -150, 30)));
      if (last >= 0) join(last, at);
      last = at;
    }
    for (const [t, side, far, lean] of phone ? CROWN_PHONE : CROWN) {
      const { x, y, r, tx, ty } = flow(t);
      const [ox, oy] = [-ty * side, tx * side];
      const [dx, dy] = [ox + tx * lean, oy + ty * lean];
      const d = Math.hypot(dx, dy);
      const [ux, uy] = [dx / d, dy / d];
      const end = t > 0.95 ? 0.55 : 0;
      const [bx, by] = [x + ox * r * (0.84 - end * 0.5) + tx * r * end, y + oy * r * (0.84 - end * 0.5) + ty * r * end];
      const thick = between(rng, 0.85, 1.2) * Math.min(1, 0.55 + r / 70);
      let before = -1;
      // Broad where it leaves the sheet, a neck, and a round head that is about to come off.
      for (const [k, w] of [[0, 14], [0.62, 5.6], [1, 7.6]] as const) {
        const bend = k * k * 7;
        const at = add(bead(bx + ux * far * k + tx * bend, by + uy * far * k + ty * bend, deep(t), w * thick, ux * 260 * k + tx * 120, uy * 260 * k - 60));
        if (before >= 0) join(before, at);
        before = at;
      }
      const tip = between(rng, 4, 9.5);
      const gone = far + 7.6 * thick + tip + between(rng, 5, 13);
      drop(bead(bx + ux * gone + tx * 9, by + uy * gone + ty * 9, deep(t) + between(rng, -40, 40), tip, ux * 330 + tx * 90, uy * 330 - 70));
    }
    for (const [t, across, r] of phone ? [] : HOLES) {
      const f = flow(t);
      const [x, y] = [f.x + f.ty * across * f.r, f.y - f.tx * across * f.r];
      const [a, b] = [-1, 1].map((e) => add(bead(x + f.tx * e * r * 0.8, y + f.ty * e * r * 0.8, deep(t), r * low, f.tx * 210, f.ty * 170 - 60)));
      join(a, b, 2);
    }
  }
  // Loose drops of every size, never one upon another.
  const alone: [number, number, number][] = [];
  const room = (x: number, y: number, r: number) =>
    free(x, y, r) && alone.every(([u, v, w]) => Math.hypot(u - x, v - y) > w + r + 4) && beads.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 5) &&
    (!whole || Array.from({ length: 40 }, (_, i) => along(way, i / 39)).every(([u, v, w]) => Math.hypot(u - x, v - y) > w + r + 6));
  const place = (x: number, y: number, r: number) => {
    if (!room(x, y, r)) return;
    alone.push([x, y, r]);
    drop(bead(x, y, between(rng, -90, 130), r, between(rng, -140, 140), between(rng, -230, 0)));
  };
  const big: Way = phone
    ? [[-46, 104, 15], [536, 104, 17], [512, -52, 13], [-20, -112, 12], [566, 62, 9], [-66, 52, 8], [528, -104, 8]]
    : whole
      ? [[541, 118, 25], [606, 208, 19], [-18, -66, 19], [44, -112, 12], [36, -32, 9], [100, -30, 7], [752, 66, 17], [738, 134, 10], [724, -26, 21], [676, -92, 13], [772, 6, 9], [-24, 24, 8], [640, 262, 10]]
      : [[-14, -52, 15], [52, -34, 9], [150, -58, 19], [262, -36, 11], [368, -62, 14], [470, -40, 9], [540, 60, 16], [-22, 78, 8]];
  for (const [x, y, r] of big) place(x, y, r);
  for (let tries = 0; tries < 1500 && strands.length < most; tries++) {
    const [x0, y0] = whole ? along(way, rng()) : [between(rng, -20, 620), between(rng, -160, 170)];
    place(x0 + (rng() + rng() - 1) * 170, y0 + (rng() + rng() - 1) * 140, 2.4 + 10 * rng() ** 2.4);
  }
  return { beads, strands };
}

/** Where a bead is when time has gone on by `t` seconds, seen from `yaw` and `pitch`; its size goes with it. */
export function seen(b: Bead, t: number, yaw: number, pitch: number, middle: number): [x: number, y: number, r: number] {
  const [x, y] = [b.x + b.vx * t - middle, b.y + b.vy * t + (FALL * t * t) / 2];
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const [x1, z1] = [x * c + b.z * s, b.z * c - x * s];
  const near = FAR / Math.max(200, FAR - z1);
  const y1 = y - 30 + z1 * pitch;
  return [middle + x1 * near + b.ox, 30 + y1 * near + b.oy, b.r * near];
}

/** Numbers of all pieces for the shader: ends, and radii with how far the piece lies in front of the title. `place` = title's corner and css px per unit. */
export function pieces(s: Splash, t: number, yaw: number, pitch: number, place: { x: number; y: number; k: number }, ends: Float32Array, sizes: Float32Array): number {
  const middle = 360;
  // The sheet is thin: let go, it draws together into threads at once and those into drops. The holes run open first.
  const run = clamp(t / 0.34, 0, 1);
  const gathers = 1 - 0.76 * run * run * (3 - 2 * run);
  s.strands.forEach(({ a, b, long, kind }, i) => {
    const slim = (r0: number) => (kind === 2 ? (t > 0.2 ? 0 : 1 + t * 9) : r0 > 15 && kind === 0 ? Math.max(gathers, 12 / r0) : 1);
    const [x, y, ra] = seen(s.beads[a], t, yaw, pitch, middle);
    let [x1, y1, rb] = a === b ? [x, y, ra] : seen(s.beads[b], t, yaw, pitch, middle);
    const r = ra * slim(s.beads[a].r);
    rb *= slim(s.beads[b].r);
    let [thin, torn] = [1, 0];
    if (a !== b && kind === 0) {
      // Pulled apart it gets thin, then it tears and draws together into a drop.
      const stretch = Math.hypot(x1 - x, y1 - y) / long;
      thin = 1 / Math.sqrt(Math.max(1, stretch));
      torn = Math.max(clamp((stretch - 1.6) / 0.6, 0, 1), clamp(t * 5 - 0.3 - (r + rb) * 0.022, 0, 1));
      x1 += (x - x1) * torn;
      y1 += (y - y1) * torn;
      thin += (1.1 - thin) * torn;
      rb += (r - rb) * torn;
    }
    ends.set([place.x + x * place.k, place.y + y * place.k, place.x + x1 * place.k, place.y + y1 * place.k], i * 4);
    sizes.set(pack(r * thin * place.k, rb * thin * place.k, kind || torn), i * 2);
  });
  return s.strands.length;
}

/** The hand goes through at (x, y), units: what is near is carried along and shoved aside. Time stands, so it is as if in honey. */
export function push(beads: readonly Bead[], t: number, yaw: number, pitch: number, x: number, y: number, vx: number, vy: number, wide: number, out: number): void {
  for (const b of beads) {
    const [bx, by] = seen(b, t, yaw, pitch, 360);
    const [dx, dy] = [bx - x, by - y];
    const d = Math.hypot(dx, dy);
    if (d > wide) continue;
    const k = (1 - d / wide) ** 0.8;
    b.ux += vx * k + (dx / (d + 6)) * out * k;
    b.uy += vy * k + (dy / (d + 6)) * out * k;
  }
}

/** Glides on and comes to a halt; `home` = it goes back to its place. True while something moves. */
export function drift(beads: readonly Bead[], dt: number, home: boolean): boolean {
  let moves = false;
  const [slow, back] = [Math.exp(-dt * 6.5), home ? Math.exp(-dt * 2.1) : 1];
  for (const b of beads) {
    if (!b.ox && !b.oy && !b.ux && !b.uy) continue;
    b.ox = (b.ox + b.ux * dt) * back;
    b.oy = (b.oy + b.uy * dt) * back;
    b.ux *= slow;
    b.uy *= slow;
    const far = Math.hypot(b.ox, b.oy);
    if (far > 150) {
      b.ox *= 150 / far;
      b.oy *= 150 / far;
    }
    if (Math.hypot(b.ux, b.uy) > 2 || (home && far > 0.15)) moves = true;
    else {
      b.ux = b.uy = 0;
      if (home) b.ox = b.oy = 0;
    }
  }
  return moves;
}

export const unitsOf = (ink: Rect) => ({ x: ink.left, y: ink.top, k: ink.width / 499 });
