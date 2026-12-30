/** What happens in the snow: gusts, the hand, a kick, and the storm that stops. Pure: no page, no canvas. */
import { between, clamp, type Rng } from "../kit";
import { gather, knock, type Caps } from "./caps";
import { buryClumps, createClumps, dropClump, stepClumps, stirClumps, type Clumps } from "./clumps";
import { edgeAt, fill, lineAt, pick, plough, type Field } from "./field";
import { createGrains, GRAIN_KIND, stepGrains, toss, type Grains } from "./grains";
import type { Scene } from "./layout";
import type { SnowFieldParams } from "./params";

/** Speed of a full gust, px/s. */
export const GALE = 1500;
/** The storm that stops: it slams in, stands still in the air, falls. */
export const SLAM_S = 0.8;
export const HELD_S = 3.1;
const FALL_S = 0.95;

interface Gust {
  age: number;
  amp: number;
  length: number;
}

export interface Play {
  l: Scene;
  f: Field;
  caps: Caps | null;
  rng: Rng;
  set: SnowFieldParams;
  time: number;
  gust: Gust | null;
  nextGust: number;
  /** Where the front of the gust is. */
  front: number;
  /** The wind now (negative = out of the picture, over the title), what the hand adds, the way it has gone. */
  wind: number;
  hand: number;
  way: { x: number; y: number };
  fall: number;
  density: number;
  /** 1 while the flakes hang still. */
  still: number;
  held: { age: number; landed: boolean } | null;
  /** The hollow the hand makes among hanging flakes. */
  hollow: { x: number; y: number; k: number };
  /** Letters throwing off their snow one after the other. */
  shed: number | null;
  grains: Grains;
  clumps: Clumps;
  goes: number;
  /** The last place of the stroke, and whether it is pressed. */
  last: { x: number; y: number } | null;
  pressed: boolean;
  /** Time the snow on the ground has not lived through yet: it goes at half the rate of the air. */
  owed: number;
  busy: boolean;
}

export function createPlay(l: Scene, f: Field, caps: Caps | null, rng: Rng, set: SnowFieldParams): Play {
  // The page opens into a blizzard that is already blowing; then it clears.
  return {
    l, f, caps, rng, set, time: 0, gust: { age: 0.55, amp: set.wind, length: 2.9 }, nextGust: set.every * between(rng, 0.8, 1.2), front: l.width + 60,
    wind: -GALE * 0.85 * set.wind, hand: 0, way: { x: 0, y: 0 }, fall: 90, density: 0.8, still: 0,
    held: null, hollow: { x: 0, y: 0, k: 0 }, shed: null, grains: createGrains(), clumps: createClumps(), goes: 0, last: null, pressed: false, owed: 0, busy: true,
  };
}

export function blow(p: Play, amp: number, length: number): void {
  p.gust = { age: 0, amp, length };
  p.front = p.l.width + 60;
}

const envelope = (g: Gust): number => {
  const up = clamp(g.age / 0.7, 0, 1);
  const down = clamp((g.length - g.age) / 1.5, 0, 1);
  return g.amp * up * up * (3 - 2 * up) * down * down * (3 - 2 * down) * (0.86 + 0.14 * Math.sin(g.age * 5.3) * Math.cos(g.age * 2.1));
};

/** A handful of snow from a place on the ground. */
function spray(p: Play, x: number, w: number, n: number, vx: number, up: number, spread: number, clods: number): void {
  const { f, rng, l } = p;
  const far = 0.45 + 0.55 * Math.exp(-w / l.ground.d0);
  const y = lineAt(f, x, w);
  for (let k = 0; k < n; k++) {
    const clod = k < clods;
    const angle = between(rng, -1, 1) * spread;
    const speed = up * between(rng, 0.25, 1) * (clod ? 0.8 : 1) * far;
    toss(p.grains, rng, {
      x: x + between(rng, -9, 9) * far, y: y - between(rng, 0, 5),
      vx: vx * between(rng, 0.3, 1) + Math.sin(angle) * speed, vy: -Math.cos(angle) * speed,
      size: (clod ? between(rng, 1.5, 4.6) : 0.55 + 1.25 * rng() ** 2) * far * (l.phone ? 0.85 : 1), strength: clod ? 1 : between(rng, 0.45, 1), kind: clod ? GRAIN_KIND.clod : GRAIN_KIND.grain,
      floor: y + between(rng, -3, 10) * far, away: Math.max(0, w - between(rng, -14, 26)), life: clod ? 3 : between(rng, 0.7, 2.1),
    });
  }
}

/** Powder that rises from a place on the ground and opens out. */
function puff(p: Play, x: number, w: number, n: number, vx: number, up: number, spread: number, size: number): void {
  const { rng, l } = p;
  const far = 0.45 + 0.55 * Math.exp(-w / l.ground.d0);
  const y = lineAt(p.f, x, w);
  for (let k = 0; k < n; k++) {
    const angle = between(rng, -1, 1) * spread;
    const speed = up * between(rng, 0.12, 1) * far;
    toss(p.grains, rng, {
      x: x + between(rng, -16, 16) * far, y: y - 4 * far, vx: vx * between(rng, 0.4, 1) + Math.sin(angle) * speed, vy: -Math.cos(angle) * speed,
      size: size * between(rng, 0.45, 1.5) * far, strength: 1, kind: GRAIN_KIND.billow, floor: y, away: w, life: between(rng, 0.55, 1.5),
    });
  }
}

const tumble = (p: Play) => (x: number, y: number, size: number) => {
  const { rng, l } = p;
  const w = Math.max(0, l.stand - between(rng, 6, 30) * l.s);
  const floor = lineAt(p.f, x, w);
  toss(p.grains, rng, { x, y, vx: between(rng, -14, 14) + p.wind * 0.04, vy: between(rng, 0, 26), size: clamp(size * 0.42, 1, 3.4), strength: 1, kind: GRAIN_KIND.clod, floor, away: w, life: 3 });
  for (let k = 0; k < 2; k++) toss(p.grains, rng, { x: x + between(rng, -3, 3), y, vx: between(rng, -26, 26) + p.wind * 0.1, vy: between(rng, -18, 22), size: between(rng, 0.45, 0.95), strength: between(rng, 0.3, 0.8), floor: floor + 4, away: w, life: between(rng, 0.6, 1.5) });
  if (rng() < 0.3) toss(p.grains, rng, { x, y, vx: between(rng, -20, 20) + p.wind * 0.05, vy: between(rng, -10, 30), size: between(rng, 7, 13) * l.s, strength: 1, kind: GRAIN_KIND.billow, floor, away: w, life: between(rng, 0.6, 1.1) });
};

/** The hand from its last place to here, in screen px. Pressed it ploughs, else a finger only grazes the snow. */
export function stroke(p: Play, x: number, y: number, vx: number, vy: number): boolean {
  const { f, l, rng } = p;
  const from = p.last ?? { x, y };
  p.last = { x, y };
  if (p.held && p.held.age > SLAM_S * 0.8) {
    Object.assign(p.hollow, { x, y });
    return true;
  }
  const way = Math.hypot(x - from.x, y - from.y);
  if (way < 0.5) return false;
  const speed = Math.hypot(vx, vy);
  const u = l.phone ? 0.8 : l.s;
  const steps = Math.min(60, Math.max(1, Math.ceil(way / (6 * u))));
  let met = false;
  let air = 0;
  for (let k = 1; k <= steps; k++) {
    const sx = from.x + ((x - from.x) * k) / steps;
    const sy = from.y + ((y - from.y) * k) / steps;
    const r = (p.pressed ? 17 : 9) * u;
    const box = p.caps?.box;
    if (p.caps && box && sx > box.left - r && sx < box.left + box.width + r && sy > box.top - 2 * r && sy < box.top + box.height + 2 * r) {
      met = knock(p.caps, (cx, cy) => Math.abs(cx - sx) < r && Math.abs(cy - 4 - sy) < r * 1.15, tumble(p)) > 0 || met;
    }
    const w = pick(f, sx, sy);
    if (w === null) {
      air++;
      continue;
    }
    met = true;
    const far = 0.5 + 0.5 * Math.exp(-w / l.ground.d0);
    if (!p.pressed) {
      plough(f, sx, w, 9 * u * far, 3.2 * u * far, 0, 0);
      if (speed > 260 && rng() < 0.4) spray(p, sx, w, 1, vx * 0.16, 90, 0.9, 0);
      continue;
    }
    // A slow hand sinks in; a fast one skims, wider and flatter, and throws the powder up behind it.
    const fast = clamp((speed - 350) / 1300, 0, 1);
    const wide = (30 + 7 * fast) * u * far;
    const taken = plough(f, sx, w, wide, 15 * u * far * p.set.depth, clamp(vx / 300, -1, 1), clamp(-vy / 300, -1, 1));
    stirClumps(p.clumps, sx, w, wide, vx * 0.12);
    if (taken < 12) continue;
    if (rng() < 0.42 - 0.2 * fast) {
      const side = rng() < 0.5 ? -1 : 1;
      const along = between(rng, -1, 1) * wide;
      dropClump(p.clumps, rng, sx + along, w + side * wide * between(rng, 0.75, 1.15), between(rng, 1.3, 3.3) * far * u, vx * 0.05, between(rng, -14, 14));
    }
    spray(p, sx, w, 1 + Math.round(4 * fast), vx * 0.3, 110 + 330 * fast, 0.75, rng() < 0.12 + 0.2 * fast ? 1 : 0);
    if (speed > 120 && rng() < 0.3 + 0.55 * fast) puff(p, sx, w, 1, vx * (0.4 - 0.12 * fast), 45 + 330 * fast, 0.7, (14 + 9 * fast) * u);
  }
  // Through the air the hand is wind.
  if (p.pressed && air > 0 && speed > 250) {
    p.hand = clamp(p.hand + ((vx * 0.35) / steps) * air, -GALE, GALE);
    p.density = Math.max(p.density, clamp(speed / 2600, 0.12, 0.6));
    met = true;
  }
  // What was drawn stays for a while.
  if (met) p.nextGust = Math.max(p.nextGust, p.time + (p.pressed ? 7 : 3.5));
  return met;
}

/** A click: a kick into the snow. The second shakes the title out, at the third the storm stands still. */
export function kick(p: Play, x: number, y: number): void {
  const { f, l, rng } = p;
  if (p.held) {
    // Into the hanging flakes: they make room, and come back.
    if (p.still > 0.5) Object.assign(p.hollow, { x, y, k: 2.3 });
    return;
  }
  const go = p.goes++ % 3;
  const u = l.phone ? 0.75 : l.s;
  const at = pick(f, x, y);
  // On the title or in the air: the snow under it.
  const w = at ?? clamp(l.stand * 0.9, 0, l.ground.rows * l.ground.cell * 0.8);
  if (go === 2) {
    p.held = { age: 0, landed: false };
    Object.assign(p.hollow, { x, y, k: 0 });
    p.nextGust = p.time + 14;
    return;
  }
  const far = 0.5 + 0.5 * Math.exp(-w / l.ground.d0);
  plough(f, x, w, 52 * u * far, 27 * u * far * p.set.depth, 0, 0);
  stirClumps(p.clumps, x, w, 60 * u * far, 0);
  for (let k = 0; k < 14; k++) dropClump(p.clumps, rng, x + between(rng, -56, 56) * u * far, w + between(rng, -56, 56) * u * far, between(rng, 1.4, 3.6) * u * far, between(rng, -40, 40), between(rng, -40, 40));
  // A column of powder that opens out, a skirt of it around, and lumps.
  const n = l.phone ? 0.5 : 1;
  puff(p, x, w, 64 * n, 0, 960 * u, 0.56, 16 * u);
  puff(p, x, w, 34 * n, 0, 430 * u, 1.3, 15 * u);
  spray(p, x, w, 380 * n, 0, 1500 * u, 0.42, 0);
  spray(p, x, w, 170 * n, 0, 760 * u, 1.25, 0);
  spray(p, x, w, 70 * n, 0, 620 * u, 0.75, 70 * n);
  if (go === 0) {
    if (p.caps) knock(p.caps, (cx, cy) => Math.hypot(cx - x, (cy - y) * 0.8) < 74 * u * (0.7 + 0.6 * rng()), tumble(p));
    p.nextGust = p.time + 7;
  } else {
    p.shed = p.caps ? p.caps.box.left - 10 : null;
    blow(p, 0.95 * p.set.wind, 3.2);
    p.front = l.width + 900;
    p.nextGust = p.time + 12;
  }
}

export function release(p: Play, vx: number): void {
  p.pressed = false;
  if (Math.abs(vx) > 700) p.hand = clamp(p.hand + vx * 0.25, -GALE, GALE);
}

function hold(p: Play, dt: number): number {
  const h = p.held;
  if (!h) return 0;
  h.age += dt;
  if (h.age < SLAM_S) {
    p.density = Math.max(p.density, clamp(h.age / (SLAM_S * 0.7), 0, 1));
    return -GALE * 1.5 * p.set.wind * clamp(h.age / 0.25, 0, 1);
  }
  const falling = h.age - SLAM_S - HELD_S;
  if (falling < 0) {
    p.still += (1 - p.still) * (1 - Math.exp(-dt * 13));
    p.hollow.k += (1 - p.hollow.k) * (1 - Math.exp(-dt * 6));
    p.density = 1;
    return 0;
  }
  p.still *= Math.exp(-dt * 9);
  p.hollow.k *= Math.exp(-dt * 7);
  p.fall = 60 + 1500 * falling;
  if (falling > 0.42 && !h.landed) {
    // All of it comes down at once: the field is new.
    h.landed = true;
    const { l, rng } = p;
    for (let k = 0; k < 46; k++) spray(p, between(rng, 0, l.width), between(rng, 0.05, 0.95) * l.ground.rows * l.ground.cell, 6, 0, 170, 1.1, 0);
    for (let k = 0; k < 26; k++) puff(p, between(rng, 0, l.width), between(rng, 0.05, 0.9) * l.ground.rows * l.ground.cell, 1, 0, 130, 1, 22 * l.s);
    fill(p.f, 30, -1e6, -1);
    p.clumps.n = p.clumps.rolling = 0;
    if (p.caps) gather(p.caps, 1.5);
  }
  if (h.landed) p.density *= Math.exp(-dt * 7);
  if (falling > FALL_S) {
    p.held = null;
    p.fall = 90;
    p.density = 0;
  }
  return 0;
}

export function stepPlay(p: Play, dt: number): void {
  const { l, f } = p;
  p.time += dt;
  let want = hold(p, dt);
  if (!p.held) {
    if (p.time >= p.nextGust && !p.pressed) {
      blow(p, between(p.rng, 0.45, 0.72) * p.set.wind, between(p.rng, 2.6, 3.6));
      p.nextGust = p.time + p.set.every * between(p.rng, 0.75, 1.5);
    }
    if (p.gust) {
      p.gust.age += dt;
      want = -GALE * envelope(p.gust);
      p.front -= 1250 * dt;
      if (p.gust.age > p.gust.length) p.gust = null;
    }
    const storm = clamp(Math.abs(want) / GALE, 0, 1);
    p.density += (storm - p.density) * (1 - Math.exp(-dt * (storm > p.density ? 4 : 2.8)));
    if (storm === 0 && p.density < 0.03) p.density = 0;
  }
  p.hand *= Math.exp(-dt * 1.7);
  if (Math.abs(p.hand) < 6) p.hand = 0;
  const slow = p.held && p.held.age > SLAM_S ? 16 : 5;
  p.wind += (want + p.hand - p.wind) * (1 - Math.exp(-dt * slow));
  if (Math.abs(p.wind) < 1.5 && !want) p.wind = 0;
  p.way.x += p.wind * dt;
  p.way.y += (p.still > 0.02 && p.held && p.held.age < SLAM_S + HELD_S ? p.fall * (1 - p.still) : p.fall) * dt;

  if (p.shed !== null && p.caps) {
    const from = p.shed;
    p.shed += 620 * dt;
    const to = p.shed;
    knock(p.caps, (cx) => cx >= from && cx < to, tumble(p));
    if (to > p.caps.box.left + p.caps.w) p.shed = null;
  }
  const blast = clamp(Math.abs(p.wind) / GALE, 0, 1.2);
  p.owed += dt;
  const live = p.owed >= 0.029 ? p.owed : 0;
  if (live) p.owed = 0;
  if (blast > 0.12 && p.gust) {
    if (live) {
      fill(f, live * 1.5 * blast, p.front, -1);
      buryClumps(p.clumps, live * 1.5 * blast, p.front);
    }
    // A gust tears powder off the crest.
    if (p.rng() < blast * 0.8) {
      const x = between(p.rng, l.slope[0] - 40, l.width);
      const y = edgeAt(f, x);
      const w = pick(f, x, y + 2);
      if (w !== null) spray(p, x, w, 2, p.wind * 0.3, 60, 0.7, 0);
    }
  }
  if (live && p.caps && p.shed === null && p.density > 0.1 && !p.held) gather(p.caps, live * 0.4 * p.density);
  stepGrains(p.grains, dt, p.wind, (x, w, size, vx) => dropClump(p.clumps, p.rng, x, w, size, vx * 0.35, 0));
  stepClumps(p.clumps, f, dt);
  p.busy = p.pressed || p.gust !== null || p.held !== null || p.shed !== null || p.density > 0 || p.wind !== 0 || p.grains.n > 0 || p.clumps.rolling > 0;
}
