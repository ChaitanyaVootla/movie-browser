/**
 * The fire as a small living thing: how it burns, what the storm and the visitor's hand do to it, and what happens the
 * second and the third time. Pure state and steps; the renderer only reads it.
 */
import { between, clamp, createRng, lerp, smoothstep, type Rng } from "../kit";
import { heapsOf, stepHeaps, type Heap } from "./caps";
import { nearFire, type EmberScene } from "./layout";
import { SOURCES } from "./flame.glsl";
import type { EmberBedParams } from "./params";
import { stepCrumbs, stepPuffs, stepSparks, strike, type Crumb, type Puff, type Spark } from "./sparks";
import { dry, firstSticks, oldest, PILE_SLOTS, SLOTS, stepSticks, type Stick } from "./sticks";


interface Gust {
  age: number;
  power: number;
  way: 1 | -1;
  hold: number;
}

export interface Play {
  scene: EmberScene;
  params: EmberBedParams;
  rng: Rng;
  time: number;
  /** What there is to burn, how hot the coals are, how strongly it flames (about 1 at rest). */
  fuel: number;
  coals: number;
  flame: number;
  /** Air from a slow hand; the shelter of a still one. */
  breath: number;
  shelter: number;
  /** Wind over the fire, px/s at scale 1. */
  wind: number;
  gusts: Gust[];
  /** The storm and the light of the whole hero, which only ever follows slowly. */
  drift: { x: number; y: number; vx: number; vy: number };
  hero: number;
  /** Where the flames lean, and how brightly each half lights the snow. */
  lean: number;
  light: { left: number; right: number };
  draught: number;
  sticks: Stick[];
  sparks: Spark[];
  puffs: Puff[];
  crumbs: Crumb[];
  /** Snow on the letters and what falls off it. */
  heaps: Heap[];
  falls: Crumb[];
  hand: { x: number; y: number; vx: number; vy: number; seen: number; down: boolean; moved: number };
  held: Stick | null;
  goes: number;
  lastGo: number;
  touched: number;
  nextGust: number;
  nextPop: number;
  owedSpark: number;
  owedSmoke: number;
  /** The third time: seconds since it was blown out, or below 0. One coal that breathes; stars: seconds since they rose. */
  dark: number;
  coal: { x: number; hot: number };
  stars: number;
  later: { at: number; run: () => void }[];
}

export function createPlay(scene: EmberScene, tops: Float32Array | null, seed: number, params: EmberBedParams): Play {
  const rng = createRng(seed);
  return {
    scene, params, rng, time: 0, fuel: 0.96, coals: 0.7, flame: 1, breath: 0, shelter: 0, wind: 24, gusts: [],
    drift: { x: rng() * 900, y: rng() * 900, vx: 160, vy: 70 }, hero: 0.95, lean: 0.1, light: { left: 0.9, right: 0.9 }, draught: 0,
    sticks: firstSticks(scene, rng), sparks: [], puffs: [], crumbs: [], heaps: heapsOf(tops, scene.ink?.height ?? 0, rng), falls: [],
    hand: { x: -999, y: -999, vx: 0, vy: 0, seen: -9, down: false, moved: -9 }, held: null, goes: 0, lastGo: -9, touched: -9,
    nextGust: 2.3, nextPop: 1.1, owedSpark: 0, owedSmoke: 0, dark: -1, coal: { x: 0, hot: 0 }, stars: -1, later: [],
  };
}

export function after(p: Play, delay: number, run: () => void): void {
  p.later.push({ at: p.time + delay, run });
}

const spread = (p: Play, by: number) => (p.rng() + p.rng() - 1) * by;

/** Sparks jump from a place in the fire (x at scale 1). */
export function crackle(p: Play, n: number, x = spread(p, 34), force = 1): void {
  const { fire, s } = p.scene;
  for (let i = 0; i < n; i++) {
    const up = between(p.rng, 150, 390) * force;
    strike(p.sparks, fire.x + (x + spread(p, 5)) * s, fire.y - (6 + p.rng() * 10) * s, (spread(p, 170) * force + p.wind * 0.25) * s, -up * s, between(p.rng, 0.7, 2.6), between(p.rng, 0.55, 1.4) * Math.sqrt(s), p.rng);
  }
}

function puff(p: Play, x: number, y: number, o: { r: number; thick: number; up: number; life: number }): void {
  if (p.puffs.length > 26) p.puffs.shift();
  const s = p.scene.s;
  p.puffs.push({ x, y, vx: p.wind * 0.3 * s, vy: -o.up * s, r: o.r * s, grow: o.r * 1.5 * s, age: 0, life: o.life, thick: o.thick, seed: p.rng(), turn: p.rng() * 6 });
}

/** Lumps of snow break from the bank behind and fall into the coals. */
function lumps(p: Play, n: number): void {
  const { fire, s } = p.scene;
  for (let i = 0; i < n; i++) {
    after(p, i * 0.07 + p.rng() * 0.05, () => {
      const x = fire.x + spread(p, 40) * s;
      p.crumbs.push({ x, y: fire.y - (24 + p.rng() * 5) * s, vx: spread(p, 26) * s, vy: -40 * s * p.rng(), r: between(p.rng, 1.6, 4.4) * s, age: 0, floor: fire.y - (3 - p.rng() * 9) * s, melts: true });
    });
  }
}

/** Snow slides off the letters: those nearest to the fire first. */
export function shake(p: Play, share: number): void {
  const { ink, s } = p.scene;
  if (!ink) return;
  const order = [...p.heaps].filter((h) => h.slide < 0 && h.high > h.most * 0.3).sort((a, b) => Math.abs(ink.left + a.to - p.scene.fire.x) - Math.abs(ink.left + b.to - p.scene.fire.x));
  order.slice(0, Math.ceil(order.length * share)).forEach((h, i) => {
    after(p, 0.05 + i * 0.045 + p.rng() * 0.08, () => {
      h.slide = 0;
      const n = clamp(Math.round((h.to - h.from) / 5), 2, 7);
      for (let k = 0; k < n && p.falls.length < 60; k++) {
        const x = ink.left + lerp(h.from, h.to, (k + p.rng()) / n);
        p.falls.push({ x, y: ink.top + h.y - h.high * p.rng(), vx: spread(p, 20) + p.wind * 0.12, vy: 10 + p.rng() * 30, r: Math.max(0.8, h.high * between(p.rng, 0.28, 0.62)), age: 0, floor: ink.top + ink.height - p.rng() * 4 * s, melts: false });
      }
    });
  });
}

/** Counts what the visitor did to the fire; every third time ends differently. */
function strong(p: Play): number {
  if (p.dark >= 0 || p.time - p.lastGo < 1.6) return 0;
  p.lastGo = p.time;
  p.goes++;
  if (p.goes === 2) {
    lumps(p, 9);
    after(p, 0.25, () => shake(p, 1));
    after(p, 0.5, () => crackle(p, 16, 14));
  }
  if (p.goes >= 3) {
    p.goes = 0;
    blowOut(p);
  }
  return p.goes || 3;
}

/** The storm takes it. For a breath there is nothing but snow; then one coal, twice; then it comes back. */
export function blowOut(p: Play): void {
  if (p.dark >= 0) return;
  p.dark = 0;
  p.gusts.push({ age: 0, power: 1.25, way: 1, hold: 0.75 });
  p.coal.x = between(p.rng, -16, 16);
  after(p, 0.55, () => {
    for (let i = 0; i < 5; i++) after(p, i * 0.16, () => puff(p, p.scene.fire.x + spread(p, 26) * p.scene.s, p.scene.fire.y - 12 * p.scene.s, { r: 13, thick: 0.4, up: 46, life: 2 }));
  });
  after(p, 3.55, () => {
    p.stars = 0;
    p.fuel = 1.12;
    p.breath = 1;
    crackle(p, 34, 0, 1.15);
  });
  after(p, 3.8, () => crackle(p, 20, 8, 1.1));
  after(p, 4.2, () => {
    p.dark = -1;
    p.lastGo = p.time;
  });
}

/** How far the third time has come: 1 while the fire is out. */
const outNow = (p: Play) => (p.dark < 0 ? 0 : smoothstep(0.22, 0.6, p.dark) * (1 - smoothstep(3.5, 3.62, p.dark)));

export function gust(p: Play, power: number, way: 1 | -1): void {
  const now = p.gusts.find((g) => g.way === way && g.age < 0.9);
  if (now) {
    // One long stroke is one gust.
    now.hold = Math.min(1.1, now.age + 0.3);
    now.power = Math.max(now.power, power);
    return;
  }
  p.gusts.push({ age: 0, power, way, hold: 0.42 + 0.2 * power });
}

/** The hand is wind: slowly near the fire a breath, fast a gust. */
export function stroke(p: Play, x: number, y: number, vx: number, vy: number, dt: number): boolean {
  const h = p.hand;
  Object.assign(h, { x, y, vx, vy, seen: p.time });
  const speed = Math.hypot(vx, vy);
  if (speed > 60) h.moved = p.time;
  const near = nearFire(p.scene, x, y, 260);
  if (near <= 0) return false;
  p.touched = p.time;
  if (p.held) return true;
  if (speed > 900 && near > 0.1) {
    const way = vx < 0 ? -1 : 1;
    const fresh = !p.gusts.some((g) => g.age < 0.9 && g.power > 0.7);
    gust(p, clamp(0.72 + (speed - 900) / 4200, 0.72, 1.1) * lerp(0.75, 1, near), way);
    if (fresh) {
      strong(p);
      crackle(p, 7);
    }
  } else if (speed > 35) p.breath = Math.min(1, p.breath + near * dt * 3.4 * smoothstep(35, 170, speed) * (1 - 0.6 * smoothstep(520, 900, speed)));
  return true;
}

/** A click: the wood cracks. */
export function crack(p: Play): void {
  p.touched = p.time;
  const inFire = p.sticks.filter((s) => s.place === "fire");
  const s = inFire[Math.floor(p.rng() * inFire.length)];
  if (s) s.rock.v += (p.rng() < 0.5 ? -1 : 1) * between(p.rng, 1.6, 2.6);
  p.coals = Math.min(1.35, p.coals + 0.3);
  p.flame = Math.min(1.7, p.flame + 0.12);
  crackle(p, 15, s ? SLOTS[s.slot].x * 0.8 : 0, 1.05);
  if (strong(p) === 1) after(p, 0.12, () => shake(p, 0.35));
}

export function take(p: Play, s: Stick, x: number, y: number): void {
  s.place = "held";
  p.held = s;
  Object.assign(p.hand, { x, y });
  p.touched = p.time;
}

/** Let go: over the fire it falls into it, elsewhere it goes back to the pile. */
export function release(p: Play): void {
  const s = p.held;
  p.hand.down = false;
  p.held = null;
  if (!s) return;
  p.touched = p.time;
  if (nearFire(p.scene, s.x, s.y, 150) <= 0.05) {
    s.place = "pile";
    return;
  }
  const slot = oldest(p.sticks, s.y > p.scene.fire.y - 26 * p.scene.s);
  const old = p.sticks.find((o) => o.place === "fire" && o.slot === slot);
  if (old) p.sticks.splice(p.sticks.indexOf(old), 1);
  const empty = s.slot;
  Object.assign(s, { place: "falling", slot, vy: 0 });
  after(p, 9, () => {
    if (p.sticks.some((o) => o.place === "pile" && o.slot === empty) || p.sticks.filter((o) => o.place === "pile").length >= PILE_SLOTS) return;
    // The next one lies under the snow of the pile and comes out of it.
    const next = dry(p.scene, p.rng, empty);
    next.rest = 0;
    p.sticks.push(next);
  });
}

function stepWind(p: Play, dt: number): void {
  let push = 0;
  for (let i = p.gusts.length - 1; i >= 0; i--) {
    const g = p.gusts[i];
    g.age += dt;
    const e = smoothstep(0, 0.16, g.age) * (1 - smoothstep(g.hold, g.hold + 0.55, g.age));
    push += g.way * g.power * e;
    if (g.age > g.hold + 0.6) p.gusts.splice(i, 1);
  }
  const calm = 1 - 0.94 * p.shelter;
  const t = p.time;
  const air = 26 + 16 * Math.sin(t * 0.73) + 13 * Math.sin(t * 1.61 + 2) + 9 * Math.sin(t * 3.3 + 1);
  const want = (air * p.params.storm + push * 560) * calm;
  p.wind += (want - p.wind) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(p.wind) ? 13 : 4.5)));
  const d = p.drift;
  const across = (150 + 40 * Math.sin(t * 0.37) + Math.max(-1.4, push) * 620) * (0.55 + 0.45 * p.params.storm);
  d.vx += (across - d.vx) * (1 - Math.exp(-dt * 3.4));
  d.vy += (74 + 16 * Math.sin(t * 0.9) - d.vy) * (1 - Math.exp(-dt * 2));
  d.x += d.vx * dt;
  d.y += d.vy * dt;
}

function stepFire(p: Play, dt: number): void {
  const { fire, s } = p.scene;
  const out = outNow(p);
  const hurt = smoothstep(120, 520, Math.abs(p.wind));
  p.breath *= Math.exp(-dt * 0.85);
  p.fuel = Math.max(0.74, p.fuel - dt * 0.006 * p.flame);
  const flicker = 0.07 * Math.sin(p.time * 2.3) + 0.05 * Math.sin(p.time * 5.1 + 1);
  let want = p.fuel * (1 + 0.72 * p.breath + 0.34 * p.shelter + flicker) * (1 - 0.88 * hurt);
  if (p.dark >= 0) want = out > 0.2 ? 0 : p.dark > 3 ? 1.75 : want;
  const rate = want < p.flame ? (out > 0.2 ? 6 : 3.4) : p.dark > 3 ? 5.5 : 1.05 + 2.1 * p.breath;
  p.flame += (want - p.flame) * (1 - Math.exp(-dt * rate));
  // Air makes coals glow, also the air that kills the flames.
  let hot = 0.56 + 0.12 * p.fuel + 0.5 * p.breath + 0.42 * hurt * (0.8 + 0.2 * Math.sin(p.time * 5));
  if (p.dark >= 0) hot = p.dark > 3.4 ? 1.3 : lerp(hot, 0.035, smoothstep(0.35, 1.1, p.dark));
  p.coals += (hot - p.coals) * (1 - Math.exp(-dt * (hot > p.coals ? 5 : p.dark >= 0 ? 4 : 1.1)));
  p.coal.hot = p.dark < 0 ? 0 : 0.62 * bell(p.dark, 1.62, 0.36) + 0.95 * bell(p.dark, 2.68, 0.42);
  p.draught += dt * (0.03 + p.wind * 0.0009 + 0.09 * p.breath);
  const gone = clamp(Math.abs(p.wind) / 420, 0, 1);
  p.lean += (clamp(p.wind / 260, -1, 1) - p.lean) * (1 - Math.exp(-dt * 6));
  const shine = p.flame * (1 - 0.35 * gone) + 0.05 * p.coals;
  const [a, b] = [1 + 0.11 * Math.sin(p.time * 7.1) + 0.08 * Math.sin(p.time * 11.7 + 2), 1 + 0.11 * Math.sin(p.time * 6.3 + 4) + 0.08 * Math.sin(p.time * 13.1)];
  const soft = 1 - Math.exp(-dt * 16);
  p.light.left += (shine * a * (1 - 0.35 * p.lean) - p.light.left) * soft;
  p.light.right += (shine * b * (1 + 0.35 * p.lean) - p.light.right) * soft;
  // The hero as a whole darkens and brightens slowly, however wildly the fire is treated.
  p.hero += (Math.min(1.45, p.flame) - p.hero) * (1 - Math.exp(-dt / (p.flame < p.hero ? 0.42 : 0.8)));

  // Sparks go up all the time, more in the wind; now and then the wood pops.
  p.owedSpark += dt * (0.9 + 3.2 * p.breath + 26 * hurt * Math.min(1, p.coals)) * (1 - out) * clamp(p.flame + hurt, 0.2, 1.4);
  while (p.owedSpark > 1) {
    p.owedSpark--;
    crackle(p, 1, spread(p, 46), 0.8);
  }
  if (p.time > p.nextPop) {
    p.nextPop = p.time + between(p.rng, 2.2, 6);
    if (out < 0.1) crackle(p, 3 + Math.floor(p.rng() * 5));
  }
  p.owedSmoke += dt * (0.5 + 5 * hurt + (p.dark > 0.5 && p.dark < 3 ? 2.4 : 0));
  while (p.owedSmoke > 1) {
    p.owedSmoke--;
    puff(p, fire.x + spread(p, 30) * s, fire.y - (24 + 50 * clamp(p.flame, 0, 1.2)) * s, { r: 15, thick: 0.17 + 0.16 * hurt, up: 60, life: 1.9 });
  }
  if (p.stars >= 0) {
    p.stars += dt;
    if (p.stars > 7.6) p.stars = -1;
  }
}

const bell = (t: number, at: number, w: number) => Math.exp(-(((t - at) / w) ** 2));

export function stepPlay(p: Play, dt: number): void {
  p.time += dt;
  if (p.dark >= 0) p.dark += dt;
  for (let i = p.later.length - 1; i >= 0; i--) {
    if (p.later[i].at > p.time) continue;
    const [due] = p.later.splice(i, 1);
    due.run();
  }
  const quiet = p.hand.down && !p.held && p.time - p.hand.moved > 0.12;
  p.shelter += ((quiet ? 1 : 0) - p.shelter) * (1 - Math.exp(-dt * (quiet ? 4 : 3)));
  if (p.time > p.nextGust) {
    p.nextGust = p.time + p.params.every * between(p.rng, 0.65, 1.35);
    // It fans the fire as well: after a gust there is more to burn.
    if (p.dark < 0 && p.shelter < 0.3 && p.time - p.touched > 2.5) {
      gust(p, between(p.rng, 0.62, 0.86) * Math.min(1.1, p.params.storm + 0.2), 1);
      p.fuel = Math.min(1, p.fuel + 0.22);
      after(p, 0.45, () => shake(p, 0.3));
    }
  }
  stepWind(p, dt);
  stepFire(p, dt);
  const { s } = p.scene;
  const { caught, landed } = stepSticks(p.scene, p.sticks, { flame: p.flame, air: clamp(p.breath + Math.abs(p.wind) / 600, 0, 1), hand: p.held ? p.hand : null }, dt);
  for (const k of landed) {
    crackle(p, 16, SLOTS[k.slot].x * 0.6);
    for (let i = 0; i < 12; i++) after(p, i * 0.11, () => puff(p, k.x + spread(p, k.half * 0.8), k.y - 5 * s, { r: 9, thick: 0.42, up: 42, life: 1.5 }));
    p.coals = Math.min(1.2, p.coals + 0.15);
  }
  for (const k of caught) {
    p.fuel = Math.min(1.22, p.fuel + 0.24);
    p.breath = Math.min(1, p.breath + 0.45);
    crackle(p, 9, SLOTS[k.slot].x * 0.6);
  }
  stepSparks(p.sparks, (40 + p.wind * 0.95) * s, s, p.time, dt);
  stepPuffs(p.puffs, (30 + p.wind * 0.7) * s, dt);
  for (const c of stepCrumbs(p.crumbs, p.wind * s, dt)) {
    puff(p, c.x, c.y - 4 * s, { r: 7 + c.r / s, thick: 0.62, up: 95, life: 1.25 });
    p.flame = Math.max(0.12, p.flame - 0.05);
  }
  stepCrumbs(p.falls, p.wind * s, dt);
  stepHeaps(p.heaps, p.params.storm, dt);
}

const PLACES = [-41, -30, -18, -8, 3, 13, 24, 34, 43, -22, 5, 29];

/** The places where gas leaves the wood, in px from the fire's middle at scale 1: across, up, half width, how much. The last three burn behind. */
export function sourcesOf(p: Play, out: Float32Array): void {
  const t = p.time;
  const f = p.flame;
  for (let i = 0; i < SOURCES; i++) {
    const behind = i >= SOURCES - 3;
    // Each flame has its own better and worse moments, and wanders along its stick.
    const mood = 0.5 + 0.5 * Math.sin(t * (0.9 + i * 0.13) + i * 2.4) * Math.sin(t * (0.53 + i * 0.07) + i * 1.3);
    const mid = 1 - Math.abs(PLACES[i]) / 58;
    const amount = clamp(f * (0.46 + 0.95 * mid) * (0.62 + 0.62 * mood) - 0.08, 0, 1);
    out[i * 4] = PLACES[i] + 5 * Math.sin(t * 0.7 + i * 1.9);
    out[i * 4 + 1] = (behind ? 13 : 5) + 2 * Math.sin(i * 2.2);
    out[i * 4 + 2] = (2.7 + 4.3 * mid) * (0.7 + 0.45 * f) * (0.8 + 0.4 * mood);
    out[i * 4 + 3] = amount;
  }
}

/** Is anything going on that deserves every frame? */
export const busy = (p: Play): boolean => p.held !== null || p.hand.down || p.time - p.touched < 1.4 || p.dark >= 0 || (p.stars >= 0 && p.stars < 2.5);
