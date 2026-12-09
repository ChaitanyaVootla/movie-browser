/**
 * The desert floor's dust, moved by the same wind field as the tumbleweeds:
 * - haze: soft, flat lenses of blowing dust hugging the ground; the gusts
 *   raise more of them, so the floor thickens with each gust;
 * - a dust FRONT at the leading edge of each gust, so the gust is seen to
 *   arrive before it reaches a tumbleweed;
 * - grit: fine grains skittering along the ground in short hops (saltation);
 * - streaks: thin wisps racing low over the ground in strong wind;
 * - puffs and loose bits from the tumbleweeds themselves;
 * - the veil: a faint warm band over the whole floor that swells with the wind.
 *
 * Pure simulation (no DOM): the runner draws it (`draw.ts`). Screen px and
 * seconds; each particle carries the px-per-metre of its depth, so far dust
 * moves slower on screen.
 */

import type { Bit, Puff, Streak } from "./draw";
import { BASE_WIND, frontLead, windAt, type Wind } from "./wind";

/** The floor band the dust lives in (skin px). */
export interface Floor {
  /** Visible floor, left to right (desktop: from the picture's dark fade). */
  left: number;
  right: number;
  /** Where the sand meets the sky, and the near ground line. */
  horizon: number;
  ground: number;
  /** A near tumbleweed's radius, the scale of everything. */
  nearR: number;
  /** Pixels per metre on the near ground line. */
  ppm: number;
  /** Haze size and lift multiplier (phones: smaller, the floor strip is thin). */
  hazeScale: number;
  /** Light drift of sand along the floor even between gusts (off in the cheap mode). */
  drift: boolean;
}

export interface Haze {
  x: number;
  y: number;
  vx: number;
  r: number;
  grow: number;
  life: number;
  max: number;
  alpha: number;
  ppm: number;
  /** Which wisp sprite it draws. */
  variant: number;
}

export interface Grit {
  x: number;
  y: number;
  ground: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  ppm: number;
}

export interface Dust {
  puffs: Puff[];
  bits: Bit[];
  streaks: Streak[];
  haze: Haze[];
  grit: Grit[];
  /** 0..1: how thick the floor's dust veil is now. */
  veil: number;
  spawnAcc: number;
}

const CAP = {
  haze: [56, 16],
  grit: [170, 0],
  streaks: [12, 0],
  puffs: 90,
  bits: 40,
} as const;
/**
 * Dust lifts only above the breeze (its base plus the swell's peak), so a calm
 * floor stays clear and the frame loop can stop; it is at its thickest this
 * much (m/s) above that.
 */
const LIFT_OVER_BREEZE = 0.85;
const FULL_SPAN = 2.7;
/** Far dust shrinks to this share of the near size. */
const FAR_SCALE = 0.38;

export function createDust(): Dust {
  return { puffs: [], bits: [], streaks: [], haze: [], grit: [], veil: 0, spawnAcc: 0 };
}

export function clearDust(d: Dust): void {
  d.puffs.length = d.bits.length = d.streaks.length = d.haze.length = d.grit.length = 0;
  d.veil = 0;
}

/** Anything still to animate. */
export function dustBusy(d: Dust): boolean {
  return d.puffs.length + d.bits.length + d.streaks.length + d.haze.length + d.grit.length > 0 || d.veil > 0;
}

function windLift(w: Wind, v: number): number {
  const lift = BASE_WIND * w.strength + LIFT_OVER_BREEZE;
  return Math.min(1, Math.max(0, (Math.abs(v) - lift) / FULL_SPAN));
}

/** A point on the floor at depth `depth` (0 near .. 1 horizon): its y and its scale. */
function floorAt(f: Floor, depth: number): { y: number; scale: number } {
  return { y: f.ground - depth * (f.ground - f.horizon), scale: 1 - depth * (1 - FAR_SCALE) };
}

export function addHaze(
  d: Dust,
  f: Floor,
  x: number,
  depth: number,
  vx: number,
  boost: number,
  lite: boolean,
  rand: () => number,
  /** Extra height (px) a gust front throws it up to. */
  rise = 0
): void {
  if (d.haze.length >= CAP.haze[lite ? 1 : 0]) return;
  const { y, scale } = floorAt(f, depth);
  const r = f.nearR * (1.1 + rand() * 1.7) * scale * f.hazeScale;
  d.haze.push({
    x,
    y: y - r * (0.1 + rand() * 0.15) - rise * f.hazeScale * rand(),
    vx,
    r,
    grow: r * (0.15 + rand() * 0.25),
    life: 0,
    max: 1.6 + rand() * 1.8,
    alpha: Math.min(0.9, (0.4 + rand() * 0.25) * boost),
    ppm: f.ppm * scale,
    variant: Math.floor(rand() * 3),
  });
}

export function addGrit(d: Dust, f: Floor, x: number, depth: number, count: number, vx: number, lite: boolean, rand: () => number): void {
  const cap = CAP.grit[lite ? 1 : 0];
  const { y, scale } = floorAt(f, depth);
  const ppm = f.ppm * scale;
  for (let i = 0; i < count && d.grit.length < cap; i++) {
    const hop = ppm * (0.03 + rand() * 0.12);
    d.grit.push({
      x: x + (rand() - 0.5) * f.nearR * 1.2 * scale,
      y,
      ground: y,
      vx: vx * (0.5 + rand() * 0.7),
      vy: -Math.sqrt(2 * 9.8 * ppm * hop),
      life: 0,
      max: 1 + rand() * 1.6,
      size: Math.max(0.8, (0.7 + rand() * 1.1) * scale * (f.nearR / 36)),
      ppm,
    });
  }
}

/** A burst of dust raised from the floor under x (a swipe, a click, a kick). */
export function raiseDust(d: Dust, w: Wind, f: Floor, x: number, amount: number, lite: boolean, rand: () => number): void {
  const v = windAt(w, x) * f.ppm;
  const n = Math.round(amount * (lite ? 2 : 5));
  for (let i = 0; i < n; i++) {
    const depth = rand() * rand() * 0.6;
    addHaze(d, f, x + (rand() - 0.5) * f.nearR * 3, depth, v * (0.6 + rand() * 0.6), 1.8, lite, rand, f.nearR * 0.9 * amount);
  }
  if (!lite) addGrit(d, f, x, rand() * 0.3, Math.round(amount * 16), v, lite, rand);
}

/** Puffs where a tumbleweed hits or scrapes the ground. */
export function addPuffs(
  d: Dust,
  at: { x: number; ground: number; r: number; vx: number; layer: number; ppm: number },
  strength: number,
  count: number,
  rand: () => number
): void {
  const n = Math.min(count, CAP.puffs - d.puffs.length);
  for (let i = 0; i < n; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    d.puffs.push({
      x: at.x + (rand() - 0.5) * at.r * 1.8,
      y: at.ground - at.r * (0.05 + rand() * 0.2),
      vx: side * (0.2 + rand() * 0.8) * strength * 0.22 + at.vx * 0.25,
      vy: -rand() * strength * 0.16,
      r: at.r * (0.3 + rand() * 0.3),
      grow: at.r * (0.7 + rand() * 0.9),
      life: 0,
      max: 0.6 + rand() * 0.8,
      alpha: Math.min(0.75, 0.38 + (strength / at.ppm) * 0.08),
      layer: at.layer,
      ppm: at.ppm,
    });
  }
}

/** Loose bits of stem breaking off a tumbleweed. */
export function addBits(
  d: Dust,
  at: { cx: number; cy: number; ground: number; r: number; vx: number; layer: number; ppm: number },
  count: number,
  burst: number,
  rand: () => number
): void {
  const n = Math.min(count, CAP.bits - d.bits.length);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const len = at.r * (0.14 + rand() * 0.26);
    d.bits.push({
      x: at.cx + Math.cos(a) * at.r * 0.85,
      y: at.cy + Math.sin(a) * at.r * 0.85,
      vx: at.vx * 0.5 + Math.cos(a) * burst * at.r,
      vy: -rand() * at.r * 2 + Math.sin(a) * burst * at.r,
      a: rand() * Math.PI,
      va: (rand() - 0.5) * 12,
      len,
      bend: len * (rand() - 0.5) * 0.5,
      life: 0,
      max: 1.2 + rand() * 1.5,
      ground: at.ground,
      layer: at.layer,
      flutter: rand() * 6,
      ppm: at.ppm,
    });
  }
}

function addStreak(d: Dust, f: Floor, x: number, vx: number, rand: () => number, boost = 1): void {
  if (d.streaks.length >= CAP.streaks[0]) return;
  // Blown sand runs along the floor, mostly in the near half.
  const { y, scale } = floorAt(f, Math.pow(rand(), 1.6) * 0.7);
  d.streaks.push({
    x,
    y: y - f.nearR * rand() * 0.35 * scale,
    vx: vx * scale,
    len: f.nearR * (3.5 + rand() * 6) * scale,
    thick: Math.max(2.5, f.nearR * (0.09 + rand() * 0.09) * scale),
    life: 0,
    max: 0.8 + rand() * 0.9,
    alpha: Math.min(1, (0.55 + rand() * 0.35) * boost),
  });
}

function spawnFromWind(d: Dust, w: Wind, f: Floor, dt: number, lite: boolean, rand: () => number): void {
  const span = f.right - f.left;
  if (span <= 0) return;
  // The wind lifts dust wherever it blows hard enough: tries spread over the floor.
  d.spawnAcc += dt * 30 * (span / 1000);
  while (d.spawnAcc >= 1) {
    d.spawnAcc -= 1;
    const x = f.left + rand() * span;
    const v = windAt(w, x);
    const s = windLift(w, v);
    if (rand() >= s) continue;
    const depth = Math.pow(rand(), 1.4) * 0.95;
    if (rand() < 0.55) addHaze(d, f, x, depth, v * f.ppm * (1 - depth * 0.5), 1, lite, rand);
    else if (!lite) addGrit(d, f, x, depth * 0.7, 2 + Math.floor(rand() * 4), v * f.ppm * (1 - depth * 0.5), lite, rand);
    // Hard wind (a scroll, a big gust): wisps race low over the ground.
    if (!lite && s > 0.3 && rand() < 0.25) addStreak(d, f, f.left + rand() * span, v * f.ppm * (1.3 + rand() * 0.4), rand);
  }

  // The dust front: a rolling wall of dust at each gust's leading edge.
  for (const fr of w.fronts) {
    const lead = frontLead(fr);
    if (lead < f.left - 60 || lead > f.right + 60 || Math.abs(fr.amp) < 0.8) continue;
    const power = Math.min(1.6, Math.abs(fr.amp) / 2.5);
    const sign = Math.sign(fr.speed);
    // A rolling wall: several clumps a frame, thrown up higher the stronger the gust.
    let n = dt * 26 * power * (lite ? 0.5 : 1);
    while (n > 0) {
      if (rand() < n) {
        // The wall leans into the wind: its top runs ahead, its foot drags behind.
        const back = rand();
        const x = lead - sign * back * Math.abs(fr.speed) * 0.3;
        const depth = Math.pow(rand(), 1.3) * 0.9;
        const rise = f.nearR * 0.45 * power * (1 - back * 0.6);
        addHaze(d, f, x, depth * 0.8, fr.speed * (0.8 + rand() * 0.25) * (1 - depth * 0.4), 1.6, lite, rand, rise);
      }
      n -= 1;
    }
    if (!lite && rand() < dt * 22 * power) {
      addGrit(d, f, lead - sign * rand() * 30, rand() * 0.6, 3, fr.speed * 0.9, lite, rand);
    }
    if (!lite && rand() < dt * 12 * power) addStreak(d, f, lead - sign * rand() * 120, fr.speed * (1.1 + rand() * 0.3), rand, 1.2);
  }
}

/**
 * Between gusts the breeze still moves sand: a light, constant drift of low
 * haze, a few skittering grains and the odd streak, so any still shows wind.
 */
function spawnDrift(d: Dust, w: Wind, f: Floor, dt: number, rand: () => number): void {
  const k = dt * ((f.right - f.left) / 1000);
  // Upwind-biased, so the drift reads across the whole floor and not just where it piles up downwind.
  const span = f.right - f.left;
  const x = w.dir > 0 ? f.left - 60 + Math.pow(rand(), 1.4) * span : f.right + 60 - Math.pow(rand(), 1.4) * span;
  const v = windAt(w, x) * f.ppm;
  if (rand() < k * 10) addHaze(d, f, x, Math.pow(rand(), 2) * 0.6, v * 1.1, 1, false, rand);
  if (rand() < k * 9) addGrit(d, f, x, Math.pow(rand(), 1.5) * 0.5, 3, v * 1.2, false, rand);
  if (rand() < k * 5) addStreak(d, f, x, v * (1.4 + rand() * 0.4), rand, 0.9);
}

/** True when only the drift is left (no gust dust to finish): the runner then steps at a lower rate. */
export function driftOnly(d: Dust): boolean {
  return d.puffs.length + d.bits.length === 0 && d.veil < 0.02;
}

export function stepDust(d: Dust, w: Wind, f: Floor, dt: number, lite: boolean, rand: () => number): void {
  spawnFromWind(d, w, f, dt, lite, rand);
  if (f.drift && !lite) spawnDrift(d, w, f, dt, rand);
  const out = (x: number, r: number) => x < f.left - r - 220 || x > f.right + r + 220;

  // The veil: average lift along the floor, rising fast and settling slowly.
  let lift = 0;
  for (let i = 0; i < 4; i++) lift += windLift(w, windAt(w, f.left + ((i + 0.5) / 4) * (f.right - f.left)));
  lift /= 4;
  // It thickens with each gust and only slowly settles, so gusts in a row build it up.
  // Once the air is empty it clears faster, so the frame loop is not kept alive by the veil alone.
  const settling = w.fronts.length === 0;
  d.veil += (lift - d.veil) * Math.min(1, (lift > d.veil ? 1.2 : settling ? 0.9 : 0.22) * dt);
  if (d.veil < 0.01 && lift === 0) d.veil = 0;

  for (let i = d.haze.length - 1; i >= 0; i--) {
    const p = d.haze[i];
    p.life += dt;
    if (p.life >= p.max || out(p.x, p.r)) {
      d.haze.splice(i, 1);
      continue;
    }
    p.vx += (windAt(w, p.x) * p.ppm * 1.15 - p.vx) * Math.min(1, 1.5 * dt);
    p.x += p.vx * dt;
    p.y -= p.r * 0.04 * dt;
    p.r += p.grow * dt;
  }

  for (let i = d.grit.length - 1; i >= 0; i--) {
    const g = d.grit[i];
    g.life += dt;
    if (g.life >= g.max || out(g.x, 0)) {
      d.grit.splice(i, 1);
      continue;
    }
    const v = windAt(w, g.x);
    const grav = 9.8 * g.ppm;
    if (g.y >= g.ground) {
      g.y = g.ground;
      // On the ground: the wind picks it up again, or it slides to a stop.
      if (rand() < windLift(w, v) * 9 * dt) {
        g.vy = -Math.sqrt(2 * grav * g.ppm * (0.02 + rand() * 0.1));
        g.vx += (v * g.ppm * 0.9 - g.vx) * 0.5;
      } else {
        g.vx *= 1 - Math.min(1, 6 * dt);
        g.vy = 0;
      }
    } else {
      g.vx += (v * g.ppm - g.vx) * Math.min(1, 2.5 * dt);
      g.vy += grav * dt;
    }
    g.x += g.vx * dt;
    g.y = Math.min(g.ground, g.y + g.vy * dt);
  }

  for (let i = d.puffs.length - 1; i >= 0; i--) {
    const p = d.puffs[i];
    p.life += dt;
    if (p.life >= p.max) {
      d.puffs.splice(i, 1);
      continue;
    }
    p.vx += (windAt(w, p.x) * p.ppm * 0.55 - p.vx) * Math.min(1, 1.4 * dt);
    p.vy *= 1 - Math.min(1, 2.2 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += p.grow * dt;
  }

  for (let i = d.bits.length - 1; i >= 0; i--) {
    const b = d.bits[i];
    b.life += dt;
    if (b.life >= b.max) {
      d.bits.splice(i, 1);
      continue;
    }
    const g = 9.8 * b.ppm;
    b.vx += (windAt(w, b.x) * b.ppm - b.vx) * Math.min(1, 1.6 * dt);
    b.vy += (g * 0.3 + Math.sin(b.life * 9 + b.flutter) * g * 0.25) * dt;
    b.vy *= 1 - Math.min(1, 1.2 * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.va * dt;
    if (b.y > b.ground - 1) {
      b.y = b.ground - 1;
      b.vy = 0;
      b.vx *= 1 - Math.min(1, 3 * dt);
      b.va *= 1 - Math.min(1, 4 * dt);
    }
  }

  for (let i = d.streaks.length - 1; i >= 0; i--) {
    const s = d.streaks[i];
    s.life += dt;
    s.x += s.vx * dt;
    if (s.life >= s.max) d.streaks.splice(i, 1);
  }
}
