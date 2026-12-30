/**
 * What happens in the field, and when. By itself: a spark drifts over from the still's embers, one match flares, a few round it
 * catch and go out again. The visitor's fire runs through all of them; when most have burnt, fresh ones push up. Every
 * second time the wind carries sparks ahead; every third the fire is quiet and comes from both ends. Pure.
 */
import { clamp, createRng, smoothstep, type Rng } from "../kit";
import { BURNING, FRESH, LAST, SPENT, burnt, canCatch, createCrowd, light, matchAt, putOut, quiet, renew, stepCrowd, type Crowd, type Kin } from "./crowd";
import type { MatchFieldParams } from "./params";
import type { FieldScene, Stick } from "./layout";
import { createNet, stepNet, type LightNet } from "./light";

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  lasts: number;
  /** A spark that flies to a match and lights it. */
  to?: { at: number; kin: Kin; x: number; y: number; bow: number; sway: number };
}
/** "wait": the field is as it is. "burn": the visitor's fire. "vigil": the quiet one, then "gust". "after": it rests, then is renewed. */
export type Act = "wait" | "burn" | "vigil" | "gust" | "after";

export interface Play {
  scene: FieldScene;
  crowd: Crowd;
  net: LightNet;
  rng: Rng;
  time: number;
  act: Act;
  since: number;
  /** Times the whole field has burnt. */
  goes: number;
  sparks: Spark[];
  /** Matches the pointer has struck and that catch one after another. */
  struck: number[];
  fire: Kin;
  /** The one tall flame of the quiet fire: which match, and how much higher than usual. */
  tall: { at: number; high: number; hush: number };
  /** Which way the wind of the second fire blows (0 = not up yet), and how hard now, with its sign. */
  wind: number;
  blow: number;
  /** Where the soft gust that ends the quiet fire has got to (px); far below 0 = there is none. */
  sweep: number;
  /** 0..1: how dark it has become now that most have burnt; only their tips are left to be seen. */
  night: number;
  /** When each match catches in the quiet fire. */
  due: Float32Array;
  hand: { x: number; y: number; vx: number; vy: number; on: number };
  touched: number;
  nextOwn: number;
  ownFires: number;
  nextLeap: number;
  /** Seconds the light has yet to follow. */
  dark: number;
  every: number;
  own: boolean;
}

const VIGIL = 3.7;
const STANDS = 3.3;
const SWEEP = 0.85;
/** How long the burnt field glows before the fresh ones come. */
const REST = LAST + 0.35;

export function createPlay(scene: FieldScene, sticks: readonly Stick[], seed: number, params: MatchFieldParams, netHigh: number): Play {
  const crowd = createCrowd(sticks, seed);
  return {
    scene, crowd, net: createNet(scene.width, netHigh), rng: createRng(seed ^ 0x77),
    time: 0, act: "wait", since: 0, goes: 0, sparks: [], struck: [], fire: { left: 1e9 }, tall: { at: -1, high: 0, hush: 0 },
    wind: 0, blow: 0, sweep: -1e9, night: 0, due: new Float32Array(sticks.length), hand: { x: 0, y: 0, vx: 0, vy: 0, on: 0 },
    touched: -99, nextOwn: 0.7, ownFires: 0, nextLeap: 0, dark: 0, every: params.every, own: true,
  };
}

/** Which of the three fires comes next: 0 the plain wave, 1 with sparks ahead, 2 the quiet one. */
export const kindOf = (p: Play): number => p.goes % 3;

/** Lets a spark fly from (x, y) to match `at`. */
export function sendSpark(p: Play, x: number, y: number, at: number, kin: Kin, takes: number): void {
  const { hx, hy } = p.crowd;
  const [dx, dy] = [hx[at] - x, hy[at] - y];
  p.sparks.push({ x, y, vx: dx / takes, vy: dy / takes, r: p.scene.phone ? 0.9 : 1.25, life: takes, lasts: takes, to: { at, kin, x, y, bow: Math.min(70, 16 + Math.hypot(dx, dy) * 0.16), sway: p.rng() * 6 } });
}

function begin(p: Play): void {
  p.touched = p.time;
  if (p.act === "burn" || p.act === "vigil" || p.act === "gust") return;
  if (p.act === "after") return;
  p.fire = { left: 1e9 };
  p.since = 0;
  p.nextLeap = 0.7;
  p.wind = p.blow = 0;
  p.act = kindOf(p) === 2 ? "vigil" : "burn";
  if (p.act !== "vigil") return;
  p.tall.hush = 0.55;
  const { crowd: c, scene: l } = p;
  const mid = l.ink.left + l.ink.width / 2;
  // Where the crowd ends, not the few loose ones beyond it: both fronts then set out together.
  const xs = c.sticks.map((k) => k.x).sort((a, b) => a - b);
  const [from, to] = [xs[Math.floor(xs.length * 0.02)], xs[Math.floor(xs.length * 0.93)]];
  let best = Infinity;
  c.sticks.forEach((k, i) => {
    const way = Math.min(1, k.x < mid ? (mid - k.x) / (mid - from + 1) : (k.x - mid) / (to - mid + 1));
    p.due[i] = p.time + VIGIL * (1 - way) ** 0.9 + p.rng() * 0.42;
    const off = Math.abs(k.x - mid) + Math.abs(k.y - k.up - l.ink.top + l.s * 0.42) * 0.8;
    if (k.y < l.feet && off < best) [best, p.tall.at] = [off, i];
  });
  p.tall.high = 0;
}

/** A click or tap: the match there flares; farther off, a spark leaps over to the nearest. */
export function touch(p: Play, x: number, y: number): boolean {
  if (p.act === "gust" || p.act === "after") return false;
  const { crowd: c, scene: l } = p;
  const near = matchAt(c, x, y, l.phone ? 46 : 60);
  const at = near >= 0 ? near : matchAt(c, x, y, 5000, (i) => c.mode[i] === FRESH);
  if (at < 0) return false;
  begin(p);
  if (near >= 0) {
    c.hiss[at] = 0.9;
    light(c, at, p.fire, true);
  } else sendSpark(p, x, y, at, p.fire, clamp(Math.hypot(c.hx[at] - x, c.hy[at] - y) / 620, 0.25, 0.8));
  return true;
}

/** The pointer draws a line of fire from one point to another. */
export function strike(p: Play, x0: number, y0: number, x1: number, y1: number): void {
  if (p.act === "gust" || p.act === "after") return;
  const c = p.crowd;
  const far = Math.hypot(x1 - x0, y1 - y0);
  const steps = clamp(Math.ceil(far / 12), 1, 24);
  const reach = p.scene.phone ? 24 : 26;
  for (let k = 1; k <= steps; k++) {
    const [x, y] = [x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps];
    const at = matchAt(c, x, y, reach, (i) => canCatch(c, i) && !p.struck.includes(i));
    if (at >= 0) p.struck.push(at);
  }
  if (p.struck.length) begin(p);
}

/** The pointer passes: matches near it lean, flames lie over, and a fast stroke blows them out. While it is `drawing` a line of fire, that line is left alone. */
export function stroke(p: Play, x: number, y: number, vx: number, vy: number, drawing = false): boolean {
  const { crowd: c, scene: l, hand } = p;
  const reach = (l.phone ? 62 : 100) * (l.s / 105);
  const [px, py] = hand.on > 0 ? [hand.x, hand.y] : [x, y];
  Object.assign(hand, { x, y, vx, vy, on: 1 });
  const fast = Math.hypot(vx, vy) > (l.phone ? 950 : 1700);
  const len = Math.hypot(x - px, y - py);
  let met = false;
  for (let i = 0; i < c.n; i++) {
    // How near the way it came, so a quick stroke misses nobody.
    const t = len > 1 ? clamp(((c.hx[i] - px) * (x - px) + (c.hy[i] + 12 - py) * (y - py)) / (len * len), 0, 1) : 1;
    const d = Math.hypot(c.hx[i] - (px + (x - px) * t), c.hy[i] + 12 - (py + (y - py) * t)) / reach;
    if (d >= 1) continue;
    met = true;
    const k = (1 - d) ** 2;
    c.gust[i] = clamp(c.gust[i] + (vx / 1500) * k * 0.7, -1, 1);
    if (fast && d < 0.8 && c.mode[i] === BURNING && c.age[i] > (drawing ? 0.9 : 0.2) && i !== p.tall.at) putOut(c, i);
  }
  return met;
}

const lean = (p: Play): Float32Array | null => {
  const { hand, scene: l, crowd: c } = p;
  if (hand.on <= 0.02) return null;
  const { n, hx, hy, want } = c;
  const { x, y, on } = hand;
  const reach = (l.phone ? 66 : 122) * (l.s / 105);
  const drag = clamp(hand.vx / 2200, -0.45, 0.45);
  for (let i = 0; i < n; i++) {
    const dx = hx[i] - x;
    const dy = hy[i] + 14 - y;
    const d = dx < reach && dx > -reach && dy < reach && dy > -reach ? Math.sqrt(dx * dx + dy * dy) / reach : 1;
    want[i] = d >= 1 ? 0 : (1 - d) * (1 - d) * (clamp(dx / 26, -1, 1) * 0.42 + drag) * on;
  }
  return want;
};

/** Small sparks off a head, to the side to which it hisses. */
function crackle(p: Play, i: number, n: number): void {
  const { crowd: c, rng } = p;
  const k = c.sticks[i].s / 105;
  const way = c.sticks[i].seed < 0.5 ? -1 : 1;
  for (let j = 0; j < n && p.sparks.length < 80; j++) {
    const lasts = 0.16 + rng() ** 2 * 0.6;
    p.sparks.push({ x: c.hx[i], y: c.hy[i], vx: way * (rng() * 1.15 - 0.15) * 330 * k, vy: (40 - rng() * 260) * k, r: (0.4 + rng() * 0.45) * k, life: lasts, lasts });
  }
}

function fly(p: Play, dt: number): void {
  p.sparks = p.sparks.filter((k) => {
    k.life -= dt;
    if (k.to) {
      const t = 1 - Math.max(0, k.life) / k.lasts;
      const { at, x, y, bow, sway } = k.to;
      const [tx, ty] = [p.crowd.hx[at], p.crowd.hy[at]];
      const e = t * t * (1.6 - 0.6 * t);
      const nx = x + (tx - x) * e + Math.sin(t * 7 + sway) * 9 * (1 - t) * t * 2;
      const ny = y + (ty - y) * e * e - Math.sin(Math.PI * t) * bow;
      k.vx = (nx - k.x) / Math.max(dt, 0.001);
      k.vy = (ny - k.y) / Math.max(dt, 0.001);
      [k.x, k.y] = [nx, ny];
      if (k.life > 0) return true;
      p.crowd.hiss[at] = Math.max(0.55, p.crowd.hiss[at]);
      light(p.crowd, at, k.to.kin, true);
      return false;
    }
    k.vy += 330 * dt;
    k.vx *= Math.exp(-dt * 1.6);
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    return k.life > 0;
  });
}

/** A fresh match where the field's own spark lands: in front, near the embers the first time, then anywhere. */
function landing(p: Play): number {
  const { crowd: c, scene: l, rng } = p;
  const first = p.ownFires === 0;
  const aim = first
    ? { x: l.beside ? (l.ink.left + l.ink.width + l.ember.x) / 2 : l.width * 0.8, y: l.feet - l.s * 0.55 }
    : { x: l.width * (l.beside ? 0.04 + rng() * 0.48 : 0.1 + rng() * 0.8), y: l.feet - l.s * (0.6 + rng() * 0.6) };
  return matchAt(c, aim.x, aim.y, 5000, (i) => c.mode[i] === FRESH && c.sticks[i].x > 24 && c.sticks[i].x < l.width - 24);
}

/** What the field does when nobody touches it. */
function byItself(p: Play): void {
  const { crowd: c, rng } = p;
  if (!p.own || p.act !== "wait" || p.time < p.nextOwn) return;
  p.nextOwn = p.time + p.every * (0.7 + rng() * 0.7);
  const spent: number[] = [];
  for (let i = 0; i < c.n; i++) if (c.mode[i] === SPENT) spent.push(i);
  if (spent.length > 26) {
    renew(c);
    return;
  }
  if (p.ownFires > 0 && spent.length > 0 && rng() < 0.6) {
    const at = spent[Math.floor(rng() * spent.length)];
    c.glow[at] = 0.8;
    c.smoke[at] = 0.001;
    return;
  }
  const at = landing(p);
  if (at < 0) return;
  sendSpark(p, p.scene.ember.x, p.scene.ember.y, at, { left: p.ownFires === 0 ? 7 : 4 + Math.floor(rng() * 3) }, p.ownFires === 0 ? 1.5 : 2);
  p.ownFires++;
}

/** The second fire: wind gets up towards the longer side, flames lie over in it, and it carries sparks far ahead. */
function leap(p: Play, dt: number): void {
  const { crowd: c, rng, scene: l } = p;
  if (kindOf(p) !== 1 || c.burning < 3) return;
  if (!p.wind) {
    let [sum, k] = [0, 0];
    for (let i = 0; i < c.n; i++) if (c.mode[i] === BURNING) [sum, k] = [sum + c.hx[i], k + 1];
    const end = l.beside ? l.photo.left + l.photo.width * 0.3 : l.width;
    p.wind = sum / k < end / 2 ? 1 : -1;
  }
  const blow = p.blow = p.wind * smoothstep(0.3, 1.5, p.since) * (0.3 + 0.13 * Math.sin(p.time * 1.7) + 0.08 * Math.sin(p.time * 4.1));
  for (let i = 0; i < c.n; i++) if (c.mode[i] === BURNING || c.smoke[i] > 0) c.gust[i] += (blow * (0.8 + 0.4 * c.sticks[i].seed) - c.gust[i]) * (1 - Math.exp(-dt * 4));
  if (p.since < p.nextLeap || c.burning < 6) return;
  p.nextLeap = p.since + 0.2 + rng() * 0.3;
  let from = Math.floor(rng() * c.n);
  for (let k = 0; k < c.n && !(c.mode[from] === BURNING && c.age[from] < 1.6); k++) from = (from + 1) % c.n;
  if (c.mode[from] !== BURNING) return;
  const at = matchAt(c, c.hx[from] + p.wind * l.s * (1.8 + rng() * 2.6), c.hy[from] + (rng() - 0.5) * l.s * 1.1, l.s, (i) => c.mode[i] === FRESH);
  if (at >= 0) sendSpark(p, c.hx[from], c.hy[from] - 20, at, p.fire, 0.6 + rng() * 0.35);
}

/** Where the fire dies down before a gap too wide for it, a last spark carries it over. Blown out, it stays out. */
function carry(p: Play): void {
  const { crowd: c, rng } = p;
  if (kindOf(p) === 2 || p.since < Math.max(1.6, p.nextLeap) || c.burning < 1 || c.burning > c.n * 0.05 || burnt(c) > 0.72) return;
  p.nextLeap = p.since + 0.7;
  const from = c.mode.findIndex((m, i) => m === BURNING && c.age[i] > 0.3);
  const at = from < 0 ? -1 : matchAt(c, c.hx[from], c.hy[from], 5000, (i) => c.mode[i] === FRESH);
  if (at >= 0) sendSpark(p, c.hx[from], c.hy[from] - 16, at, p.fire, clamp(Math.hypot(c.hx[at] - c.hx[from], c.hy[at] - c.hy[from]) / 330, 0.5, 1.2) + rng() * 0.1);
}

/** The quiet fire: from both ends to the middle, one tall flame, a breath, and out. */
function vigil(p: Play, dt: number): void {
  const { crowd: c, tall, scene: l } = p;
  if (p.act === "vigil") {
    for (let i = 0; i < c.n; i++) if (p.time >= p.due[i] && canCatch(c, i) && c.age[i] <= 0) light(c, i, p.fire);
    const t = p.since - VIGIL - 0.2;
    const rise = smoothstep(0, 1.5, t);
    // The others go low, as if holding their breath; the one ends a little under the page's top.
    tall.hush = 0.55 + 0.45 * smoothstep(-0.1, 1.1, t);
    const room = tall.at < 0 ? 0 : (c.hy[tall.at] - (l.phone ? 14 : 76)) / (c.sticks[tall.at].s * 0.62);
    tall.high = clamp(room - 1, 0.7, 2.6) * rise * (1 + 0.05 * Math.sin(p.time * 2.1));
    if (p.since > VIGIL + STANDS) Object.assign(p, { act: "gust", since: 0 });
    return;
  }
  if (p.act !== "gust") return;
  // One soft gust from her side.
  const edge = l.width * 1.05 - (p.since / SWEEP) * l.width * 1.15;
  p.sweep = Math.max(-900, edge);
  for (let i = 0; i < c.n; i++) {
    const near = c.sticks[i].x - edge;
    if (near > -150 && near < 40) c.gust[i] += (-0.95 - c.gust[i]) * (1 - Math.exp(-dt * 11));
    if (near > 0 && c.mode[i] === BURNING) putOut(c, i);
  }
  tall.high *= Math.exp(-dt * (edge < l.ink.left + l.ink.width * 0.6 ? 12 : 0));
  if (p.since > SWEEP + 0.1 && c.burning === 0) {
    Object.assign(tall, { at: -1, high: 0, hush: 0 });
    rest(p);
  }
}

function rest(p: Play): void {
  p.act = "after";
  p.blow = 0;
  p.sweep = -1e9;
  p.since = 0;
}

export function stepPlay(p: Play, dt: number): void {
  const { crowd: c, hand } = p;
  p.time += dt;
  p.since += dt;
  byItself(p);
  if (p.struck.length) {
    while (p.struck.length && c.tokens >= 1) {
      const at = p.struck.shift() ?? 0;
      light(c, at, p.fire);
    }
  }
  if (p.act === "burn") {
    leap(p, dt);
    carry(p);
  }
  vigil(p, dt);
  stepCrowd(c, dt, lean(p), p.act === "vigil" || p.act === "gust", p.act === "after" ? p.since : p.act === "wait" || (c.burning === 0 && p.since > 1 && p.act === "burn") ? null : 0);
  const dark = smoothstep(0.3, 0.9, c.spent / Math.max(1, c.n));
  p.night += clamp(dark - p.night, -dt * 0.8, dt * 0.5);
  hand.on = hand.on < 0.02 ? 0 : hand.on * Math.exp(-dt * 1.9);
  hand.vx *= Math.exp(-dt * 7);
  fly(p, dt);
  for (const i of c.loud) crackle(p, i, Math.round(1 + 6 * c.hiss[i] * p.rng()));
  c.loud.length = 0;
  const t = p.tall;
  p.dark += dt;
  // The light is slow: every third picture is enough.
  if (p.dark > 0.038) {
    stepNet(p.net, c, t.at >= 0 ? { x: c.sticks[t.at].x, y: c.sticks[t.at].y, w: t.high / 2 } : null, p.dark, t.hush);
    p.dark = 0;
  }

  // The last stragglers do not keep the others waiting.
  if (p.act === "burn" && c.burning <= c.n * 0.03 && !p.struck.length && !p.sparks.some((k) => k.to) && p.since > 1) {
    if (burnt(c) > 0.72) rest(p);
    else if (c.burning > 0) return;
    // Blown out half way: the rest is still there to be lit; left alone, the field makes itself new.
    else if (p.time - p.touched > 24) {
      renew(c);
      Object.assign(p, { act: "wait", nextOwn: p.time + 7 });
    }
  } else if (p.act === "after") {
    if (p.since > REST && c.moving === 0 && burnt(c) > 0) {
      renew(c);
      p.goes++;
      Object.assign(p, { act: "wait", nextOwn: p.time + 9, touched: p.time });
    }
  }
}

/** Nothing moves: no picture is needed until `nextOwn` (or until a field left half burnt renews itself). */
export const still = (p: Play): boolean => quiet(p.crowd) && p.sparks.length === 0 && p.struck.length === 0 && p.net.all < 0.0005 && p.hand.on === 0 && p.act !== "vigil" && p.act !== "gust";
/** Seconds until something happens by itself. */
export function untilNext(p: Play): number {
  if (p.act === "after") return Math.max(0.05, REST - p.since);
  if (p.act === "burn") return Math.max(0.05, 24.05 - (p.time - p.touched));
  return p.own ? Math.max(0.05, p.nextOwn - p.time) : 1e6;
}
/** Only embers cool: a few pictures a second will do. */
export const onlyEmbers = (p: Play): boolean => p.crowd.burning + p.crowd.smoking + p.crowd.moving + p.crowd.stir === 0 && p.sparks.length === 0 && p.hand.on === 0;
