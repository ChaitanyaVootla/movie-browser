/** The story: shots hang in the air, the visitor cuts them, and now and then the title pays for it. No DOM, no drawing. */
import { createRng, fromPicture, type Point, type Rng } from "../kit";
import { WHOLE } from "./bullet";
import { GRIPS, SIGN } from "./figure";
import { cutInTwo, settle, slugAt, stepHalf, type Blow, type Half } from "./halves";
import type { Scene } from "./layout";
import { crossed, letterAt, middleX, slope, SOLID, STEM, stepDamage, wound, type Damage, type Tape } from "./letters";
import { fire, hanging, pointing, stepShot, whereIs, type Shot } from "./shots";
import { DRAW, newSlash, SHEATHE, STROKE, timeScale, type Slash } from "./slash";
import { cross, toScreen, unit, type V3 } from "./space";
import { burst, newSparks, type Sparks } from "./sparks";

export interface Light {
  at: V3;
  /** Real seconds. */
  t: number;
  k: number;
}
/** A hairline over a bullet: this is where the blade would go. */
export interface Mark {
  s: Shot;
  dir: Point;
  /** Seconds since it came, for the glint that runs along it. */
  t: number;
  /** The hand is over it (else it is only an invitation, and goes by itself). */
  held: boolean;
  k: number;
}
export interface World {
  rng: Rng;
  scene: Scene;
  tops: (x: number) => number;
  /** The scene's own time, which nearly stops at a cut, and the real one (s). */
  clock: number;
  real: number;
  sinceCut: number;
  /** How much of the time reaches the hanging bullets, 0..1: it moves when the visitor does. */
  flow: number;
  shots: Shot[];
  halves: Half[];
  slashes: Slash[];
  sparks: Sparks;
  damage: Damage[];
  lights: Light[];
  /** Real seconds since each sword was drawn, -1 = it is on his back. */
  drawn: [number, number];
  /** How far each sword is lifted in its scabbard, ready to go, 0..1. */
  ready: [number, number];
  mark: Mark | null;
  /** Real seconds since the sign went out, -1 = it is on. */
  dark: number;
  cuts: number;
  wounds: number;
  /** Things that happen a moment later (real time). */
  next: { at: number; run: () => void }[];
  /** On him, layer px. */
  isHim: (x: number, y: number) => boolean;
}

const layAtMost = (w: World) => (w.scene.phone ? 1 : 3);
const HALVES = 11;
const TAPES: readonly Tape[] = ["tape", "plaster", "cross"];

export function newWorld(seed: number, scene: Scene, tops: World["tops"], isHim: World["isHim"]): World {
  return {
    rng: createRng(seed), scene, tops, isHim,
    clock: 0, real: 0, sinceCut: -1, flow: 0,
    shots: [], halves: [], slashes: [], sparks: newSparks(), damage: [], lights: [],
    drawn: [-1, -1], ready: [0, 0], mark: null, dark: -1, cuts: 0, wounds: 0, next: [],
  };
}

const later = (w: World, s: number, run: () => void) => void w.next.push({ at: w.real + s, run });
const inkPoint = (w: World, letter: number, v: number): Point => ({ x: w.scene.ink.left + w.scene.ink.width * middleX(letter), y: w.scene.ink.top + w.scene.ink.height * v });

function shoot(w: World, slot: number, delay: number): void {
  const s = w.scene.slots[slot];
  if (!s) return;
  let to: V3;
  if (s.letter >= 0) {
    const { ink } = w.scene;
    to = [ink.left + ink.width * SOLID[s.letter][0], ink.top + ink.height * SOLID[s.letter][1], 0];
  } else {
    const k = (w.scene.cam.p * 0.9 - s.hang[2]) / (s.hang[2] - s.from[2]);
    to = [s.hang[0] + (s.hang[0] - s.from[0]) * k, s.hang[1] + (s.hang[1] - s.from[1]) * k, w.scene.cam.p * 0.9];
  }
  w.shots.push(fire(w.rng, slot, s, to, delay));
}
/** The first volley. `hung` = they hang already (reduced motion, or the hero was measured again). */
export function volley(w: World, hung = false): void {
  w.scene.slots.forEach((_, i) => shoot(w, i, 0.12 + i * 0.13));
  if (hung) for (const s of w.shots) Object.assign(s, { age: 9, u: 1 });
}

const seenAt = (w: World, s: Shot) => toScreen(w.scene.cam, whereIs(s));
const inAir = (w: World) => w.shots.filter((s) => s.age > 0.25 && s.straight === 0).map((s) => ({ s, p: seenAt(w, s) })).filter(({ p }) => p.s < 4);

/** The sword on that side of him, unless it is out already or off the picture. */
function swordFor(w: World, at: Point, force?: 0 | 1): 0 | 1 {
  const { shoulders, seen } = w.scene;
  const near: 0 | 1 = force ?? (at.x < (shoulders[0].x + shoulders[1].x) / 2 ? 0 : 1);
  const other = (1 - near) as 0 | 1;
  const out = (i: 0 | 1) => w.drawn[i] >= 0 && w.drawn[i] < STROKE;
  return !seen[near] || (out(near) && seen[other] && !out(other) && force === undefined) ? other : near;
}

/** Draws a sword through a point; `done` runs when the edge is there. */
function stroke(w: World, at: Point, dir: Point, done: () => void, force?: 0 | 1): void {
  const { shoulders, blade, w: wide, h: high } = w.scene;
  const sword = swordFor(w, at, force);
  const g = GRIPS[sword].out;
  w.slashes.push(newSlash(sword, shoulders[sword], { x: g[0], y: g[1] }, at, dir, blade.long, Math.hypot(wide, high) * 0.7, w.rng() * 20, w.isHim(at.x, at.y)));
  w.drawn[sword] = 0;
  w.mark = null;
  later(w, DRAW, done);
}

/** The plane of a line on the screen, through the viewer's eye. */
function blowAlong(w: World, at: Point, dir: Point): Blow {
  const { cx, cy, p } = w.scene.cam;
  const n = unit(cross([at.x - cx, at.y - cy, -p], [at.x + dir.x * 100 - cx, at.y + dir.y * 100 - cy, -p]));
  return { n, along: [dir.x, dir.y, 0], through: [cx, cy, p] };
}

function flashOfCut(w: World, at: V3, dir: Point, size: number, many: number): void {
  const way: V3 = [dir.x, dir.y, 0.1];
  burst(w.rng, w.sparks, w.clock, { at, way, speed: size * 21, open: 0.42, count: Math.round(30 * many), life: 0.85, width: 1 });
  burst(w.rng, w.sparks, w.clock, { at, way: [0, -0.25, 0.2], speed: size * 13, open: 1, count: Math.round(36 * many), life: 0.6, width: 0.8 });
  w.lights.push({ at, t: 0, k: many });
  if (w.lights.length > 2) w.lights.shift();
}

function split(w: World, body: Parameters<typeof cutInTwo>[1], at: Point, dir: Point): void {
  const s = toScreen(w.scene.cam, body.at).s;
  w.halves.push(...cutInTwo(w.rng, body, blowAlong(w, at, dir)));
  while (w.halves.length > HALVES) w.halves.shift();
  flashOfCut(w, body.at, dir, body.size, Math.min(1.2, Math.max(0.5, s)));
  w.sinceCut = 0;
}

/** Cuts this bullet along the line; the sword is already there. */
function cutShot(w: World, s: Shot, at: Point, dir: Point): void {
  const i = w.shots.indexOf(s);
  if (i < 0) return;
  w.shots.splice(i, 1);
  split(w, { at: whereIs(s), q: pointing(s), size: w.scene.size, v: [0, 0, 0], seed: s.seed }, at, dir);
  if (s.straight === 0) shoot(w, s.slot, 1.15 + w.rng() * 0.5);
  w.cuts++;
  if (w.cuts % 3 === 0) oneTooMany(w, at, dir);
  else if (w.cuts % 6 === 4) later(w, 0.42, () => shootSign(w));
}

/** Turns a tap near a bullet into a line: through both when they lie apart, else across the bullet at a slant. */
function lineFor(w: World, click: Point, p: Point, s: Shot, size: number): Point {
  const d = { x: p.x - click.x, y: p.y - click.y };
  const l = Math.hypot(d.x, d.y);
  if (l > size * 0.42) return { x: d.x / l, y: d.y / l };
  return slantOf(w, s, p);
}
/** Each bullet has its own slant, so the line that is shown is the line that is cut. */
function slantOf(w: World, s: Shot, p: Point): Point {
  const q = toScreen(w.scene.cam, s.to);
  const a = Math.atan2(q.y - p.y, q.x - p.x) + (s.seed > 0.5 ? 1 : -1) * (0.95 + ((s.seed * 7) % 1) * 0.35);
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** The hand moves over the picture: near a bullet he gets ready. */
export function hover(w: World, x: number, y: number): void {
  const near = inAir(w)
    .filter((o) => hanging(o.s))
    .map((o) => ({ ...o, d: Math.hypot(o.p.x - x, o.p.y - y) - w.scene.size * o.p.s * 0.4 }))
    .sort((a, b) => a.d - b.d)[0];
  if (!near || near.d > 40 || w.slashes.length) {
    if (w.mark) w.mark.held = false;
    return;
  }
  const dir = lineFor(w, { x, y }, near.p, near.s, w.scene.size * near.p.s);
  if (w.mark?.s === near.s) Object.assign(w.mark, { dir, held: true });
  else w.mark = { s: near.s, dir, t: 0, held: true, k: 0 };
}

/** A small invitation: time jerks on, he lifts a sword a hand's breadth, and a line of light runs over a bullet. */
export function invite(w: World): void {
  w.flow = Math.max(w.flow, 3.4);
  const good = inAir(w).filter((o) => hanging(o.s) && o.p.s > 0.55 && o.p.s < 1.6);
  const pick = good[Math.floor(w.rng() * good.length)];
  if (pick) w.mark = { s: pick.s, dir: slantOf(w, pick.s, pick.p), t: 0, held: false, k: 0 };
}
/** How long an invitation lasts (s). */
const INVITED = 1.15;

/** A tap or a click, anywhere that is not one of the page's own controls. */
export function tap(w: World, x: number, y: number): void {
  const click = { x, y };
  const near = inAir(w).map((o) => ({ ...o, d: Math.hypot(o.p.x - x, o.p.y - y) - w.scene.size * o.p.s * 0.4 })).sort((a, b) => a.d - b.d);
  const reach = w.scene.phone ? 46 : 64;
  if (near[0] && near[0].d < reach) return aim(w, near[0].s, click);
  const letter = letterAt(w.scene.ink, x, y, 6);
  if (letter >= 0 && y > w.scene.ink.top - 6) {
    const dir = slope({ x: w.rng() > 0.5 ? 1 : -1, y: 0.3 + w.rng() * 0.4 });
    return stroke(w, click, dir, () => sliceLetter(w, letter, click, dir));
  }
  if (w.isHim(x, y) && near.length > 1 && w.scene.seen[0] && w.scene.seen[1]) {
    // Him: both swords at once, one to each side, at the bullets that show best.
    const best = (side: 1 | -1) => near.filter((o) => (o.p.x - x) * side > 0).sort((m, n) => Math.abs(Math.log(m.p.s)) - Math.abs(Math.log(n.p.s)))[0];
    const [a, b] = [best(-1) ?? near[0], best(1) ?? near[1]];
    if (a.s !== b.s) {
      aim(w, a.s, a.p, 0);
      return aim(w, b.s, b.p, 1);
    }
  }
  // Between the lines of text he leaves the page alone and takes the nearest bullet.
  const [l, t, r] = w.scene.text;
  const reading = x > l && x < r && y > t;
  if (near[0] && (reading || near[0].d < reach * 3)) return aim(w, near[0].s, reading ? near[0].p : click);
  snap(w, click);
}

function aim(w: World, s: Shot, click: Point, sword?: 0 | 1): void {
  const p = seenAt(w, s);
  const dir = lineFor(w, click, p, s, w.scene.size * p.s);
  stroke(w, p, dir, () => cutShot(w, s, p, dir), sword);
}

/** Nothing there: somebody shoots at the very place, and he is quicker. */
function snap(w: World, click: Point): void {
  const { slots, cam } = w.scene;
  const from = slots.reduce((a, b) => (Math.abs(toScreen(cam, a.from).x - click.x) > Math.abs(toScreen(cam, b.from).x - click.x) ? a : b)).from;
  const to: V3 = [click.x, click.y, 0];
  const s: Shot = { ...fire(w.rng, -1, { from, hang: to, letter: -1 }, [to[0] * 2 - from[0], to[1] * 2 - from[1], 900], 0), straight: 0.36 };
  w.shots.push(s);
  later(w, s.straight - DRAW, () => {
    const dir = lineFor(w, click, click, s, w.scene.size);
    stroke(w, click, dir, () => cutShot(w, s, click, dir));
  });
}

/** The hand is dragged from a to b: whatever it crosses is cut along that way. Returns what it cut. */
export function dragCut(w: World, a: Point, b: Point, dir: Point, lettersToo: boolean): "bullet" | "letter" | null {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1) return null;
  for (const { s, p } of inAir(w)) {
    const k = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l)));
    const near = Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y);
    if (near > Math.max(w.scene.phone ? 34 : 22, w.scene.size * p.s * 0.46)) continue;
    // Taken off the board at once, so one drag does not call two swords for it.
    s.age = Math.max(s.age, 0.3);
    const at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    s.straight = 9;
    stroke(w, at, dir, () => {
      s.straight = 0;
      cutShot(w, s, at, dir);
    });
    return "bullet";
  }
  for (const h of w.halves) {
    if (h.rest || h.going || h.age < 0.14 || h.b[3] !== WHOLE[3] || h.b[0]) continue;
    const p = toScreen(w.scene.cam, h.com);
    const k = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l)));
    if (Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y) > w.scene.size * p.s * 0.34) continue;
    w.halves.splice(w.halves.indexOf(h), 1);
    split(w, { at: slugAt(h), q: h.q, size: h.size, v: h.v, seed: h.seed, a: h.a }, p, dir);
    return "bullet";
  }
  const hit = lettersToo ? crossed(w.scene.ink, a, b) : null;
  if (!hit) return null;
  const line = slope(dir);
  stroke(w, hit, dir, () => sliceLetter(w, hit.letter, hit, line));
  return "letter";
}

function sliceLetter(w: World, letter: number, at: Point, dir: Point): void {
  const { ink } = w.scene;
  // Through the body of the letter, not off its corner.
  const mid = ink.left + ink.width * STEM[letter];
  const x = Math.min(mid + ink.height * 0.14, Math.max(mid - ink.height * 0.14, at.x));
  const y = Math.min(ink.top + ink.height * 0.68, Math.max(ink.top + ink.height * 0.32, at.y));
  hurt(w, "slice", letter, { x, y }, dir);
  const spot: V3 = [x, y, 10];
  burst(w.rng, w.sparks, w.clock, { at: spot, way: [dir.x, dir.y, 0.2], speed: ink.height * 13, open: 0.3, count: 34, life: 0.7, width: 1.15 });
  burst(w.rng, w.sparks, w.clock, { at: spot, way: [0, -0.4, 0.3], speed: ink.height * 5, open: 0.9, count: 22, life: 0.8, width: 1.6, red: 1 });
  w.lights.push({ at: spot, t: 0, k: 0.8 });
  if (w.lights.length > 2) w.lights.shift();
}

function hurt(w: World, kind: Damage["kind"], letter: number, at: Point, dir: Point): void {
  const { ink } = w.scene;
  wound(w.damage, { letter, kind, x: at.x - ink.left, y: at.y - ink.top, dir, tape: TAPES[w.wounds % TAPES.length], seed: w.rng() }, w.scene.phone ? 2 : 3);
  w.wounds++;
}

/** One cut too many: the same stroke goes on through the title. */
function oneTooMany(w: World, at: Point, dir: Point): void {
  const { ink } = w.scene;
  // Not the number: with tape on it nobody could read which film this is.
  const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !w.damage.some((d) => d.letter === i));
  const line = slope(dir);
  // The letter nearest to the line as it was drawn.
  const off = (i: number) => {
    const m = inkPoint(w, i, 0.5);
    return Math.abs((m.x - at.x) * -dir.y + (m.y - at.y) * dir.x) + Math.abs(m.x - at.x) * 0.25;
  };
  const letter = free.sort((a, b) => off(a) - off(b))[0] ?? 4;
  later(w, 0.34, () => {
    const p = { x: ink.left + ink.width * middleX(letter), y: ink.top + ink.height * (0.42 + 0.14 * w.rng()) };
    stroke(w, p, line, () => sliceLetter(w, letter, p, line));
  });
}

function shootSign(w: World): void {
  const p = fromPicture(w.scene.view, SIGN[0] + (SIGN[2] - SIGN[0]) * 0.42, 250);
  if (p.x < 10) return;
  w.dark = 0;
  burst(w.rng, w.sparks, w.clock, { at: [p.x, p.y, 0], way: [0, 0.2, 0.2], speed: w.scene.size * 7, open: 1, count: 60, life: 1.1, width: 1.2 });
}

/** A bullet nobody cut. */
function arrive(w: World, s: Shot): void {
  w.shots.splice(w.shots.indexOf(s), 1);
  if (s.slot >= 0) shoot(w, s.slot, 1.4 + w.rng());
  if (s.letter < 0) return;
  const { ink } = w.scene;
  const at = { x: s.to[0], y: s.to[1] };
  const spot: V3 = [s.to[0], s.to[1], 12];
  if (w.damage.some((d) => d.letter === s.letter)) {
    // The letter has had enough: it rings off.
    burst(w.rng, w.sparks, w.clock, { at: spot, way: [-0.5, -0.8, 0.3], speed: ink.height * 16, open: 0.4, count: 34, life: 0.7, width: 1.2 });
  } else {
    hurt(w, "hole", s.letter, at, { x: 0.8, y: 0.6 });
    burst(w.rng, w.sparks, w.clock, { at: spot, way: [0, -0.3, 0.8], speed: ink.height * 9, open: 1, count: 40, life: 0.8, width: 1.7, red: 1 });
    burst(w.rng, w.sparks, w.clock, { at: spot, way: [0, 0, 0.6], speed: ink.height * 13, open: 1, count: 24, life: 0.45, width: 1.1 });
  }
  w.lights.push({ at: spot, t: 0, k: 0.55 });
  if (w.lights.length > 2) w.lights.shift();
}

/** One step of real time. Returns whether anything still moves. */
export function step(w: World, dt: number): boolean {
  w.real += dt;
  if (w.sinceCut >= 0) w.sinceCut += dt;
  const pace = timeScale(w.sinceCut);
  const t = dt * pace;
  w.clock += t;
  w.flow *= Math.exp(-dt * 2.6);
  if (w.flow < 0.08) w.flow = 0;
  let busy = w.flow > 0 || pace < 1 || w.clock < w.sparks.until;

  for (const n of w.next.filter((e) => e.at <= w.real)) {
    w.next.splice(w.next.indexOf(n), 1);
    n.run();
  }
  busy ||= w.next.length > 0;
  for (const s of [...w.shots]) {
    if (s.straight === 9) continue;
    // One fired straight at the glass keeps real time: he answers it to the moment.
    if (stepShot(s, s.straight > 0 ? dt : t, w.flow) && s.straight === 0) arrive(w, s);
    if (!hanging(s)) busy = true;
  }
  const { ink, h: high } = w.scene;
  const lying = () => w.halves.filter((h) => h.rest && !h.going).length;
  const ground = {
    pull: w.scene.size * 17,
    // Only the tops will do: on the foot of the L it would lie across the title.
    top: (x: number) => {
      const y = w.tops(x);
      return y > ink.top + ink.height * 0.22 ? Infinity : y;
    },
    room: () => true,
    knock: (h: Half, speed: number) => {
      if (speed > 220) burst(w.rng, w.sparks, w.clock, { at: [h.com[0], h.com[1] + h.size * 0.15, h.com[2]], way: [0, -0.7, 0.2], speed: 260, open: 0.7, count: 7, life: 0.3, width: 0.9 });
      // It knocks away the one it lands on; else the oldest makes room.
      const under = w.halves.find((o) => o !== h && o.rest && !o.going && Math.abs(o.com[0] - h.com[0]) < h.size * 0.62);
      const first = under ?? (lying() >= layAtMost(w) ? w.halves.find((o) => o.rest && !o.going) : undefined);
      if (!first) return;
      const side = first.com[0] < h.com[0] ? -1 : 1;
      Object.assign(first, { rest: false, going: true, v: [side * h.size * 4, -h.size * 4.5, 60], w: [3, 4, side * 9] });
    },
  };
  for (const h of [...w.halves]) {
    stepHalf(h, t, ground);
    const turning = settle(h, t);
    const y = toScreen(w.scene.cam, h.com).y;
    // Below the title there is text to read: it is gone by then.
    const text = h.com[0] < ink.left + ink.width * 1.35 || w.scene.phone;
    if (!h.rest && y > (text ? ink.top + ink.height * 0.62 : high * 0.86)) h.going = true;
    if (h.life <= 0) w.halves.splice(w.halves.indexOf(h), 1);
    else if (!h.rest || turning || h.going || h.hot > 0.03) busy = true;
  }
  for (const s of w.slashes) s.t += dt;
  w.slashes = w.slashes.filter((s) => s.t < STROKE);
  for (const l of w.lights) l.t += dt;
  w.lights = w.lights.filter((l) => l.t < 1.6);
  for (const i of [0, 1] as const) {
    if (w.drawn[i] < 0) continue;
    w.drawn[i] += dt;
    if (w.drawn[i] > STROKE + SHEATHE) w.drawn[i] = -1;
    busy = true;
  }
  const m = w.mark;
  const lifted = m && (m.held || m.t < INVITED) ? swordFor(w, seenAt(w, m.s)) : -1;
  if (m) {
    m.t += dt;
    const on = lifted >= 0 && w.shots.includes(m.s);
    m.k += ((on ? 1 : 0) - m.k) * Math.min(1, dt * 12);
    if (!on && m.k < 0.02) w.mark = null;
    // The glint runs along it once; then the line only waits.
    if (!m.held || m.t < 0.9 || m.k < 0.99) busy = true;
  }
  for (const i of [0, 1] as const) {
    const want = i === lifted ? 1 : 0;
    const off = want - w.ready[i];
    // Up with a jerk, back with a click.
    w.ready[i] = Math.abs(off) < 0.01 ? want : w.ready[i] + off * Math.min(1, dt * (want ? 16 : 24));
    if (w.ready[i] !== want) busy = true;
  }
  if (w.dark >= 0) {
    w.dark += dt;
    busy = true;
    if (w.dark > 1.7) w.dark = -1;
  }
  if (stepDamage(w.damage, dt)) busy = true;
  return busy || w.slashes.length > 0 || w.lights.length > 0;
}

/** The sign: out with a bang, a few tries, then it holds. */
export function signNow(t: number): number {
  if (t < 0) return 1;
  if (t < 0.03) return 1.25;
  if (t < 0.62) return 0;
  const tries = [0.62, 0.68, 0.86, 0.9, 1.12, 1.2, 1.3];
  const n = tries.filter((s) => t >= s).length;
  return t > 1.3 ? 0.86 + 0.14 * Math.min(1, (t - 1.3) / 0.4) : n % 2 ? 0.75 : 0.04;
}

/** How bright a cut still lights things, by real time. */
export const lightNow = (l: Light): number => l.k * (0.7 * Math.exp(-l.t * 16) + 0.62 * Math.exp(-l.t * 3.1));
