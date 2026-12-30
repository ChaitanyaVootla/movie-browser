/** The evening on the lake: lamps come and go, the air moves, a hand stirs the water or lifts a lamp. What a click starts is in `acts.ts`. Pure. */
import { between, clamp, stepSpring, type Rng } from "../kit";
import { glowOf, light, snuff, stepFlame } from "./flame";
import { bodyOf, FARTHEST, isOpen, nearest, openNear, sameSide, stationsOf, wAt, yOf, type Lake, type Station } from "./lake";
import { createLamp, depthOf, dimLamp, driftLamp, heightStep, radiusOf, rockLamp, touch, worldOf, type Lamp } from "./lamps";
import { MOST_SMOKES, stepSmoke, type Smoke } from "./smoke";
import { addRing, heaveAt, stepRings, type Heave, type Ring } from "./waves";

export interface Drop {
  /** Hot wax, water, or a spark of light. */
  kind: "wax" | "water" | "spark";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  /** Where it meets the water; and what happens then. */
  ground: number;
  met?: () => void;
}
export interface Gust {
  x: number;
  dir: 1 | -1;
  strength: number;
  wide: number;
  speed: number;
  /** The one flame it takes, or all of the guests'. */
  takes: number | "guests" | null;
}
export interface Hand {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds since it moved. */
  rest: number;
  /** Way since its last ring. */
  way: number;
}

export interface Play {
  lake: Lake;
  rng: Rng;
  time: number;
  swell: number;
  every: number;
  lamps: Lamp[];
  rings: Ring[];
  smokes: Smoke[];
  drops: Drop[];
  later: { at: number; run: () => void }[];
  gust: Gust | null;
  calm: number;
  calmTo: number;
  goes: number;
  /** The third go is on until then. */
  mirrorUntil: number;
  nextGust: number;
  nextLamp: number;
  errand: { who: Lamp; to: Lamp; until: number; met: boolean } | null;
  hand: Hand | null;
  held: { lamp: Lamp; dx: number; dy: number; x: number; y: number; drip: number } | null;
}
export const MOST_LAMPS = 16;

export function createPlay(lake: Lake, rng: Rng, swell: number, every: number): Play {
  const { near, mid, far } = stationsOf(lake, rng);
  const lamps = [...near, ...mid, ...far].map((s) => createLamp(rng, s, true));
  return {
    lake, rng, swell, every, lamps, time: rng() * 60, rings: [], smokes: [], drops: [], later: [], gust: null, calm: 0, calmTo: 0,
    goes: 0, mirrorUntil: -1, nextGust: 0, nextLamp: 0, errand: null, hand: null, held: null,
  };
}

/** The evening begins: the flames come up from the far ones to the near ones, and the first breath and the first newcomer are not far. */
export function begin(p: Play): void {
  p.lamps.forEach((a) => {
    a.flame.burning = false;
    a.flame.lit = 0;
    a.lightIn = 0.15 + 1.1 * clamp(a.w, 0, 1) + p.rng() * 0.25;
  });
  p.nextGust = p.time + between(p.rng, 4.2, 5.4);
  p.nextLamp = p.time + between(p.rng, 1.8, 2.6);
}

export const after = (p: Play, s: number, run: () => void): void => {
  p.later.push({ at: p.time + s, run });
};

/** Middle of a lamp's flame on the screen; `up` in radii over the wax. */
export function flameAt(p: Play, a: Lamp, up = 0.62): { x: number; y: number } {
  const r = radiusOf(p.lake, a);
  return { x: a.x + r * up * 0.35 * a.flame.lean.x + r * 0.23 * Math.sin(a.roll.x), y: yOf(p.lake, a.w) - a.h * a.w - r * (0.23 + up) };
}

export function ringAt(p: Play, x: number, w: number, force: number, delay = 0): void {
  const at = worldOf(p.lake, x, w);
  addRing(p.rings, at.x, at.z, force, delay);
}

/** Water thrown up where something fell in. */
export function splash(p: Play, x: number, w: number, force: number): void {
  const U = p.lake.unit * w;
  const n = Math.round(3 + force * 9);
  for (let i = 0; i < n; i++) {
    const a = p.rng() * Math.PI * 2;
    const out = U * between(p.rng, 0.5, 1.7);
    p.drops.push({ kind: "water", x: x + Math.cos(a) * U * 0.12, y: yOf(p.lake, w), vx: Math.cos(a) * out, vy: -U * between(p.rng, 2.2, 5.2) * (0.5 + force * 0.6), size: Math.max(0.6, U * between(p.rng, 0.012, 0.03)), age: 0, life: 1.2, ground: yOf(p.lake, w) + Math.sin(a) * U * 0.2 });
  }
}

export function putOut(p: Play, a: Lamp): void {
  if (!snuff(a.flame)) return;
  a.outAt = p.time;
  a.lightIn = null;
  if (p.smokes.length >= MOST_SMOKES || radiusOf(p.lake, a) < 4) return;
  p.smokes.push({ lamp: a.id, puffs: [], left: between(p.rng, 1.1, 1.8), owed: 0, scale: clamp(radiusOf(p.lake, a) / 46, 0.16, 1.3) });
}

export const windAt = (p: Play, x: number): number => {
  const g = p.gust;
  return (g ? g.dir * g.strength * Math.exp(-(((x - g.x) / g.wide) ** 2)) : 0) - 0.03 * (1 - p.calm);
};

export function blow(p: Play, strength: number, takes: Gust["takes"], dir: 1 | -1 = -1): void {
  const W = p.lake.width;
  const wide = clamp(W * 0.13, 70, 190);
  p.gust = { dir, strength, wide, speed: clamp(W * 0.42, 240, 620), x: dir < 0 ? W + wide * 1.7 : -wide * 1.7, takes };
}

/** A lamp that has a lit one not too far off, and stands where it can be seen. */
function pickVictim(p: Play): number | null {
  const lit = p.lamps.filter((a) => a.flame.burning && a.mode === "float" && !a.leaving && a.w > 0.25);
  const good = lit.filter((a) => a.dim > 0.8 && lit.some((b) => b !== a && between2(p, a, b) < p.lake.unit * 6));
  return good.length ? good[Math.floor(p.rng() * good.length)].id : null;
}
const between2 = (p: Play, a: Lamp, b: Lamp): number => Math.hypot(a.x - b.x, depthOf(p.lake, a.w) - depthOf(p.lake, b.w));

/** The nearest lit lamp sets out to a dark one. */
function sendHelp(p: Play): void {
  if (p.errand || p.time < p.mirrorUntil) return;
  let best: { who: Lamp; to: Lamp } | null = null;
  let least = Infinity;
  for (const to of p.lamps) {
    if (to.flame.burning || to.mode !== "float" || to.guest || to.leaving || to.lightIn !== null) continue;
    for (const who of p.lamps) {
      if (!who.flame.burning || who.mode !== "float" || who.leaving || who.guest || !sameSide(p.lake, who.x, to.x)) continue;
      const d = between2(p, who, to);
      // First only those near by; if nobody comes, one from farther off.
      if (d > p.lake.unit * (p.time - to.outAt > 3 ? 18 : 7)) continue;
      if (d < least) [least, best] = [d, { who, to }];
    }
  }
  if (best) p.errand = { ...best, until: p.time + 30, met: false };
}

/** A free place for one that lies at `from`: as far as may be from the others. */
export function freeBerth(p: Play, from: number, w0?: number): Station {
  let best: Station = openNear(p.lake, from, 0.6);
  let score = -Infinity;
  for (let i = 0; i < 70; i++) {
    const w = w0 ?? nearest(p.lake) * between(p.rng, 0.25, 1);
    const x = p.rng() * p.lake.width;
    if (!isOpen(p.lake, x, w, 8) || !sameSide(p.lake, from, x)) continue;
    let gap = 260;
    for (const a of p.lamps) if (!a.leaving) gap = Math.min(gap, Math.hypot(a.home.x - x, (depthOf(p.lake, a.home.w) - depthOf(p.lake, w)) * 0.8) - p.lake.unit * (a.home.w + w) * 0.9);
    if (gap + w * 40 > score) [score, best] = [gap + w * 40, { x, w }];
  }
  return best;
}

/** The nearest place to this one that is water and has no lamp on it. */
export function clearOf(p: Play, s: Station): Station {
  const l = p.lake;
  const free = (x: number, w: number) => isOpen(l, x, w, 2) && p.lamps.every((a) => a.guest || Math.hypot(a.x - x, depthOf(l, a.w) - depthOf(l, w)) > l.unit * (a.w * a.size + w) * 0.94);
  for (let i = 0; i < 90; i++) {
    const r = l.unit * s.w * 0.075 * i;
    const [x, w] = [s.x + Math.cos(i * 2.4) * r, clamp(s.w * Math.exp((Math.sin(i * 2.4) * r) / l.focal), FARTHEST, nearest(l))];
    if (free(x, w)) return { x, w };
  }
  return s;
}

/** One more comes out of the picture, from beside the boats; when there are many the oldest goes. */
function arrive(p: Play): void {
  const l = p.lake;
  const left = p.rng() < 0.7;
  const w = between(p.rng, 0.1, 0.2);
  const x = left ? l.boats.left - between(p.rng, 6, 30) : l.boats.left + l.boats.width + between(p.rng, 6, 24);
  const at = isOpen(l, x, w, 0) ? { x, w } : openNear(l, x, w);
  const a = createLamp(p.rng, at, true);
  a.flame.lit = 0;
  a.home = freeBerth(p, a.x);
  p.lamps.push(a);
  makeRoom(p);
}

/** Too many near ones: the oldest drifts farther out. Too many at all: the farthest goes on over the horizon. */
export function makeRoom(p: Play): void {
  const busy = (a: Lamp) => a === p.held?.lamp || a === p.errand?.who || a === p.errand?.to || a.mode !== "float";
  const stay = p.lamps.filter((a) => !a.leaving && !a.guest);
  const near = stay.filter((a) => a.home.w > 0.62);
  if (near.length > (p.lake.phone ? 2 : 5)) {
    const old = near.filter((a) => !busy(a)).sort((a, b) => b.age - a.age)[0];
    if (old) old.home = freeBerth(p, old.x, between(p.rng, 0.2, 0.45));
  }
  if (stay.length <= (p.lake.phone ? MOST_LAMPS - 5 : MOST_LAMPS)) return;
  const last = stay.filter((a) => !busy(a)).sort((a, b) => a.w - b.w)[0];
  if (!last) return;
  last.leaving = true;
  last.home = { x: last.x, w: FARTHEST * 0.8 };
}

const NO_RINGS: Ring[] = [];
const heave: Heave = { sx: 0, sz: 0, up: 0 };
export const roughness = (p: Play): number => p.swell * (1 - 0.975 * p.calm);

function stepHand(p: Play, dt: number): void {
  const h = p.hand;
  if (!h) return;
  h.rest += dt;
  if (h.rest > 6) p.hand = null;
}

/** The hand moves over the water: rings under it, and what floats near goes along. */
export function stir(p: Play, x: number, y: number, vx: number, vy: number, dt: number): boolean {
  const l = p.lake;
  const w = wAt(l, y);
  const last = p.hand;
  const way = (last?.way ?? 0) + (last ? Math.hypot(x - last.x, y - last.y) : 0);
  p.hand = { x, y, vx, vy, rest: 0, way };
  if (w < FARTHEST || y > l.foot) return false;
  const speed = Math.hypot(vx, vy);
  if (way > l.unit * w * 0.6 && speed > 40) {
    p.hand.way = 0;
    ringAt(p, x, w, clamp(speed / 4200, 0.05, 0.24));
  }
  for (const a of p.lamps) {
    if (a.mode !== "float") continue;
    const reach = l.unit * a.w * 3.1;
    const d = Math.hypot(a.x - x, depthOf(l, a.w) - depthOf(l, w));
    if (d > reach) continue;
    const k = (1 - d / reach) ** 1.5 * Math.min(1, dt * 7);
    const most = 95 * Math.sqrt(a.w);
    a.vx += (clamp(vx * 0.14, -most, most) - a.vx) * k;
    a.vq += (clamp(vy * 0.22, -most, most) - a.vq) * k;
    a.spin += (clamp(vx * 0.0016, -1.2, 1.2) - a.spin) * k * 0.5;
    a.roll.v += clamp(vx * 0.0022, -1.6, 1.6) * k;
  }
  return true;
}

/** The air of a quick stroke past a flame. */
function strokeAt(p: Play, a: Lamp): number {
  const h = p.hand;
  if (!h || h.rest > 0.14 || p.held) return 0;
  const f = flameAt(p, a);
  const reach = radiusOf(p.lake, a) * 1.7 + 12;
  const d2 = ((h.x - f.x) ** 2 + (h.y - f.y) ** 2) / (reach * reach);
  if (d2 > 4) return 0;
  const speed = Math.hypot(h.vx, h.vy);
  if (d2 < 0.25 && speed > 2600) putOut(p, a);
  const away = f.x >= h.x ? 1 : -1;
  return Math.exp(-d2) * clamp((h.vx + away * Math.abs(h.vy) * 0.6) / 1000, -1.25, 1.25);
}

export const bodyNow = (p: Play, a: Lamp) => {
  const b = bodyOf(p.lake, a.x, a.w, a.size);
  return { ...b, top: b.top - a.h * a.w };
};

/** The front lamp under the finger. */
export function lampAt(p: Play, x: number, y: number, pad: number): Lamp | null {
  let best: Lamp | null = null;
  for (const a of p.lamps) {
    if (a.mode === "sink" || a.guest || (best && best.w > a.w)) continue;
    const b = bodyNow(p, a);
    if (x > b.left - pad && x < b.left + b.width + pad && y > b.top - pad && y < b.top + b.height + pad) best = a;
  }
  return best;
}

export function lift(p: Play, a: Lamp, x: number, y: number): void {
  a.mode = "held";
  a.leaving = false;
  if (p.errand && (p.errand.who === a || p.errand.to === a)) p.errand = null;
  p.held = { lamp: a, dx: x - a.x, dy: y - (yOf(p.lake, a.w) - a.h * a.w), x, y, drip: 0.18 };
  ringAt(p, a.x, a.w, 0.3);
  const r = radiusOf(p.lake, a);
  for (let i = 0; i < 6; i++)
    p.drops.push({ kind: "water", x: a.x + between(p.rng, -0.8, 0.8) * r, y: yOf(p.lake, a.w), vx: between(p.rng, -8, 8), vy: between(p.rng, -30, 10), size: Math.max(0.7, r * 0.026), age: -i * 0.07, life: 1.4, ground: yOf(p.lake, a.w) + between(p.rng, -0.1, 0.12) * r });
}

function carry(p: Play, dt: number): void {
  const g = p.held;
  if (!g) return;
  const a = g.lamp;
  const l = p.lake;
  const [x0, h0] = [a.x, a.h];
  const k = 1 - Math.exp(-dt * 17);
  a.x += (g.x - g.dx - a.x) * k;
  // Up: it leaves the water where it was. Down: it comes nearer over the water.
  const y = g.y - g.dy;
  const w = wAt(l, y);
  const to = w > a.w ? Math.min(w, nearest(l)) : a.w;
  a.w += (to - a.w) * k;
  const high = Math.max(w > a.w ? 0 : l.unit * 0.16, l.depth - (y - l.horizon) / a.w);
  a.h += (Math.min(high, (l.depth * 3) / Math.max(0.35, a.w)) - a.h) * k;
  a.vx = (a.x - x0) / Math.max(dt, 0.004);
  a.vh = (a.h - h0) / Math.max(dt, 0.004);
  // It swings from the fingers.
  stepSpring(a.roll, clamp(-a.vx * 0.0011, -0.55, 0.55), dt, 1.7, 0.2);
  stepSpring(a.pitch, clamp(a.vh * 0.0004, -0.2, 0.2), dt, 1.6, 0.25);
  a.yaw += a.vx * dt * 0.004;
  g.drip -= dt * (1 + Math.abs(a.roll.x) * 5);
  if (g.drip < 0 && a.h > l.unit * 0.3) {
    g.drip = between(p.rng, 0.28, 0.75);
    const r = radiusOf(l, a);
    const side = (a.roll.x > 0 ? 1 : -1) * between(p.rng, 0.35, 0.92);
    const spot = { x: a.x + side * r, w: a.w };
    p.drops.push({ kind: "wax", x: spot.x, y: yOf(l, a.w) - a.h * a.w - r * 0.16, vx: a.vx * 0.25, vy: 0, size: Math.max(1, r * 0.05), age: 0, life: 3, ground: yOf(l, a.w) + r * 0.2, met: () => ringAt(p, spot.x, spot.w, 0.2) });
  }
}

export function letGo(p: Play): void {
  const g = p.held;
  if (!g) return;
  p.held = null;
  const a = g.lamp;
  a.mode = "fall";
  a.vh = clamp(a.vh, -p.lake.unit * 4, p.lake.unit * 5);
  a.vx = clamp(a.vx * 0.3, -160, 160);
  a.vq = 0;
  a.home = isOpen(p.lake, a.x, a.w, 4) ? { x: a.x, w: a.w } : openNear(p.lake, a.x, a.w);
}

function stepDrops(p: Play, dt: number): void {
  for (let i = p.drops.length - 1; i >= 0; i--) {
    const d = p.drops[i];
    d.age += dt;
    if (d.age < 0) continue;
    if (d.kind !== "spark") {
      d.vy += 1500 * dt * (d.kind === "wax" ? clamp(p.lake.unit / 50, 0.6, 1.2) : clamp(p.lake.unit / 60, 0.4, 1));
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    if (d.age < d.life && (d.kind === "spark" || d.y < d.ground || d.vy < 0)) continue;
    p.drops.splice(i, 1);
    d.met?.();
  }
}

function stepGust(p: Play, dt: number): void {
  if (!p.gust) {
    if (p.time < p.nextGust || p.held || p.time < p.mirrorUntil) return;
    blow(p, between(p.rng, 0.62, 0.95), pickVictim(p));
    p.nextGust = p.time + p.every * between(p.rng, 0.72, 1.35);
  }
  const g = p.gust;
  if (!g) return;
  g.x += g.dir * g.speed * dt;
  for (const a of p.lamps) {
    if ((g.x - a.x) * g.dir < 0) continue;
    if (g.takes === "guests" ? a.guest && a.flame.burning : g.takes === a.id) {
      putOut(p, a);
      if (g.takes === "guests") after(p, between(p.rng, 0.5, 1.5), () => (a.mode = "sink"));
      else {
        g.takes = null;
        after(p, 1.3, () => sendHelp(p));
      }
    }
  }
  if (g.x < -g.wide * 2.2 || g.x > p.lake.width + g.wide * 2.2) p.gust = null;
}

function stepErrand(p: Play): void {
  const e = p.errand;
  if (!e) {
    // Anyone still in the dark is seen to in the end.
    if (Math.floor(p.time / 4) !== Math.floor((p.time - 0.05) / 4)) sendHelp(p);
    return;
  }
  if (p.time > e.until || !e.who.flame.burning || (e.to.flame.burning && !e.met)) p.errand = null;
}

export function stepPlay(p: Play, dt: number): void {
  p.time += dt;
  const l = p.lake;
  for (let i = p.later.length - 1; i >= 0; i--) {
    if (p.later[i].at > p.time) continue;
    const [{ run }] = p.later.splice(i, 1);
    run();
  }
  p.calm += (p.calmTo - p.calm) * (1 - Math.exp(-dt * (p.calmTo > p.calm ? 1.9 : 2.6)));
  if (p.calm < 0.002 && !p.calmTo) p.calm = 0;
  if (p.time > p.nextLamp && p.time > p.mirrorUntil) {
    p.nextLamp = p.time + between(p.rng, 11, 24);
    arrive(p);
  }
  stepHand(p, dt);
  stepGust(p, dt);
  stepRings(p.rings, dt);
  stepErrand(p);
  carry(p, dt);

  const rough = roughness(p) * 2.2;
  const e = p.errand;
  for (let i = p.lamps.length - 1; i >= 0; i--) {
    const a = p.lamps[i];
    a.age += dt;
    const at = worldOf(l, a.x, a.w);
    // Far off, nobody sees a ring lift them.
    heaveAt(at.x, at.z, p.time, l.unit, rough, a.w > 0.16 ? p.rings : NO_RINGS, heave);
    let own = 0;
    if (a.mode === "held") own = clamp(-a.vx / 620, -1.2, 1.2);
    else {
      const home = a.home;
      const going = e && !e.met && (e.who === a || e.to === a);
      if (going) {
        const o = e.who === a ? e.to : e.who;
        a.home = { x: o.x, w: o.w };
      }
      driftLamp(l, a, p.time, dt, going ? (e.who === a ? 2.3 + between2(p, e.who, e.to) / (l.unit * 1.3) : 0.9) : a.leaving ? 5 : 1);
      a.home = home;
      rockLamp(a, heave, dt);
      const struck = heightStep(l, a, heave.up, dt);
      if (struck > 0) {
        const force = clamp(struck / (l.unit * 11), 0.12, 1);
        ringAt(p, a.x, a.w, 0.25 + force * 0.5);
        ringAt(p, a.x, a.w, force * 0.35, 0.3);
        splash(p, a.x, a.w, force);
        a.flame.tall.v += force * 5;
        a.roll.v += between(p.rng, -1, 1) * force * 2;
        if (struck > l.unit * 12.5) {
          putOut(p, a);
          after(p, 1.4, () => sendHelp(p));
        }
      }
    }
    if (a.leaving && a.w < FARTHEST * 1.5) a.flame.burning = false;
    if (a.lightIn !== null && (a.lightIn -= dt) <= 0) {
      a.lightIn = null;
      light(a.flame);
    }
    stepFlame(a.flame, windAt(p, a.x) + strokeAt(p, a) + own - a.vx * 0.002, dt, p.time);
    dimLamp(l, a, dt);
    const gone = a.mode === "sink" ? a.h < -l.unit * 0.95 : a.leaving && a.w < FARTHEST * 1.15 && a.flame.lit < 0.02;
    if (gone) p.lamps.splice(i, 1);
  }
  touch(l, p.lamps, (a, b, speed) => {
    if (speed > 5) ringAt(p, (a.x + b.x) / 2, Math.min(a.w, b.w), clamp(speed / 160, 0.04, 0.2));
    if (e && !e.met && ((e.who === a && e.to === b) || (e.who === b && e.to === a))) {
      e.met = true;
      e.to.lightIn = 0.45;
      after(p, 0.45, () => {
        e.to.flame.lean.v += Math.sign(e.who.x - e.to.x) * 4;
      });
      e.until = p.time + 1.5;
    }
  });
  stepDrops(p, dt);
  for (let i = p.smokes.length - 1; i >= 0; i--) {
    const s = p.smokes[i];
    const a = p.lamps.find((v) => v.id === s.lamp);
    if (a?.flame.burning) s.left = Math.min(s.left, 0);
    if (!stepSmoke(s, a ? flameAt(p, a, 0.13) : null, (x) => windAt(p, x), dt, p.time)) p.smokes.splice(i, 1);
  }
}

/** How often this must be drawn: 60 for a hand or an act, 30 for the wind, else only the swell and the flames move. */
export function paceOf(p: Play): 60 | 30 | 16 {
  if (p.held || p.drops.length || p.later.some((e) => e.at < p.time + 0.4) || (p.hand && p.hand.rest < 0.9)) return 60;
  if (p.lamps.some((a) => a.mode !== "float" || a.lightIn !== null) || p.rings.some((r) => r.force > 0.24 && r.age < 1.8)) return 60;
  if (p.gust || p.smokes.length || p.calm > 0.01 || p.errand?.met || p.rings.some((r) => r.age < 1.6)) return 30;
  return 16;
}
export const lightsOf = (p: Play): Lamp[] => p.lamps.filter((a) => glowOf(a.flame) > 0.02);
