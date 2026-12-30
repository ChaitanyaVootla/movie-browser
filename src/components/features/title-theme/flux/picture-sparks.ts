/**
 * Sparks, embers and (on the third go) stars, as pure physics in picture pixels. A spark is drawn as
 * the path it flew while the shutter was open, like the ones in the photograph: head, a point it
 * bends through, tail.
 */
import type { Rng } from "./chase";

export type Kind = "spark" | "ember" | "star";

export interface Spark {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The middle and the end of its trail. */
  mx: number;
  my: number;
  tx: number;
  ty: number;
  age: number;
  life: number;
  /** Width in picture pixels; near ones are wide and soft. */
  size: number;
  /** 0 the cold light of the streaks, 1 the fire's. */
  heat: number;
  /** Its own number, for flutter and twinkle. */
  own: number;
  /** Where a star comes to rest. */
  sx: number;
  sy: number;
}

export const MAX_SPARKS = 240;
/** Floats per spark on the way to the GPU: head + middle, tail + size + softness, colour + trail's strength. */
export const SPARK = 12;
const GRAVITY = 620;
const FLOOR = 716;
/** The shutter: how long the head's path stays visible. */
const TRAIL_S = 0.05;

export interface Air {
  /** The visitor's hand in picture pixels; pull 0..1. */
  hand: { x: number; y: number; vx: number; vy: number; pull: number } | null;
  /** 1 = normal time, 0 = everything stands still. */
  time: number;
  clock: number;
  /** Stars may hang (the third go). */
  hang: boolean;
}

export function add(list: Spark[], s: Pick<Spark, "x" | "y" | "vx" | "vy"> & Partial<Spark>, rng: Rng): Spark | null {
  if (list.length >= MAX_SPARKS) return null;
  const made: Spark = { kind: "spark", mx: s.x, my: s.y, tx: s.x, ty: s.y, age: 0, life: 0.5 + rng() * 0.6, size: 1.3 + rng() * 1.2, heat: 0, own: rng(), sx: 0, sy: 0, ...s };
  list.push(made);
  return made;
}

/** `n` sparks thrown from a point along a direction, spread around it. */
export function throwSparks(list: Spark[], rng: Rng, at: { x: number; y: number; dx: number; dy: number }, n: number, speed: number, heat: number, spread = 0.5): void {
  for (let i = 0; i < n; i++) {
    const turn = (rng() + rng() - 1) * spread;
    const v = speed * (0.35 + 0.85 * rng() * rng() + 0.2 * rng());
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [vx, vy] = [(at.dx * c - at.dy * s) * v, (at.dx * s + at.dy * c) * v];
    // They left over the last moments, not all in this one: no knot of light where they start.
    const since = 0.012 + rng() * 0.07;
    add(list, {
      x: at.x + vx * since, y: at.y + vy * since, vx, vy, mx: at.x + vx * since * 0.5, my: at.y + vy * since * 0.5, tx: at.x, ty: at.y,
      heat, life: 0.4 + rng() * 0.75,
    }, rng);
  }
}

/** An ember off the fire: slow, and now and then close to the lens. */
export function addEmber(list: Spark[], rng: Rng, lift = 1): void {
  const near = rng();
  const x = 1190 + rng() * 720;
  add(list, {
    kind: "ember", x, y: 655 - rng() * 30, vx: 20 + rng() * 70, vy: -(70 + rng() * 120) * lift,
    size: near > 0.88 ? 6 + rng() * 6 : 1.7 + rng() * 1.5, heat: 1, life: (1.3 + rng() * 1.9) * (0.7 + 0.3 * lift),
  }, rng);
}

/** One step for all of them; the dead are taken out. */
export function stepSparks(list: Spark[], realDt: number, air: Air): void {
  const dt = realDt * air.time;
  for (const s of list) {
    if (s.kind === "star") {
      stepStar(s, realDt, air);
      continue;
    }
    s.age += dt;
    if (dt <= 0) continue;
    if (s.kind === "ember") {
      // Rises with the heat, swept about by it, slower as it cools.
      const cool = 1 - s.age / s.life;
      s.vx += (Math.sin(air.clock * (2.1 + s.own * 2) + s.own * 40) * 190 + 24) * dt;
      s.vy += (-90 * cool + 34) * dt + Math.cos(air.clock * (1.7 + s.own) + s.own * 70) * 90 * dt;
      s.vx *= Math.exp(-dt * 1.5);
      s.vy *= Math.exp(-dt * 0.9);
    } else {
      s.vy += GRAVITY * dt;
      const drag = Math.exp(-dt * 1.7);
      s.vx *= drag;
      s.vy *= drag;
    }
    pullTo(s, air, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.kind === "spark" && s.y > FLOOR + s.own * 26 && s.vy > 0) {
      // Off the road once, with little left.
      s.vy *= -0.34;
      s.vx *= 0.62;
      s.y = FLOOR + s.own * 26;
      s.age += (s.life - s.age) * 0.35;
    }
    const k = 1 - Math.exp(-dt / TRAIL_S);
    s.mx += (s.x - s.mx) * k * 1.0;
    s.my += (s.y - s.my) * k * 1.0;
    s.tx += (s.mx - s.tx) * k;
    s.ty += (s.my - s.ty) * k;
  }
  let kept = 0;
  for (const s of list) if (s.age < s.life) list[kept++] = s;
  list.length = kept;
}

/** Towards the hand and round it: it is chased, not hit. */
function pullTo(s: Spark, air: Air, dt: number): void {
  const h = air.hand;
  if (!h || h.pull <= 0) return;
  const dx = h.x - s.x;
  const dy = h.y - s.y;
  const d = Math.hypot(dx, dy);
  const reach = 340;
  if (d > reach || d < 1) return;
  const near = (1 - d / reach) * h.pull * (s.kind === "ember" ? 0.35 : 1);
  const side = s.own > 0.5 ? 1 : -1;
  s.vx += ((dx / d) * 6400 + (-dy / d) * side * 2200 + (h.vx - s.vx) * 2.2) * near * dt;
  s.vy += ((dy / d) * 6400 + (dx / d) * side * 2200 + (h.vy - s.vy) * 2.2) * near * dt;
}

/** Glides to its place in the sky, hangs there, and falls when the sky lets go. */
function stepStar(s: Spark, dt: number, air: Air): void {
  s.age += dt;
  if (air.hang) {
    const k = 1 - Math.exp(-dt / (0.35 + 0.5 * s.own));
    s.vx = ((s.sx - s.x) * k) / Math.max(dt, 1e-3);
    s.vy = ((s.sy - s.y) * k) / Math.max(dt, 1e-3);
    s.x += (s.sx - s.x) * k;
    s.y += (s.sy - s.y) * k;
  } else {
    // Let go: a spark again.
    s.kind = "spark";
    s.age = 0;
    s.life = 0.9 + s.own * 0.9;
    s.vx = 60 + 160 * s.own;
    s.vy = 40;
  }
  const t = 1 - Math.exp(-dt / 0.06);
  s.mx += (s.x - s.mx) * t;
  s.my += (s.y - s.my) * t;
  s.tx += (s.mx - s.tx) * t;
  s.ty += (s.my - s.ty) * t;
}

/** The sparks in the air become stars, spread over the open sky. */
export function hangAll(list: Spark[], rng: Rng, sky: { x0: number; x1: number; y0: number; y1: number }): void {
  for (const s of list) {
    if (s.kind !== "spark") continue;
    s.kind = "star";
    s.age = 0;
    s.life = 99;
    // Each goes on along its own way, up into the sky.
    const on = s.x + s.vx * 0.35 + (rng() - 0.5) * 760;
    s.sx = on > sky.x0 && on < sky.x1 ? on : sky.x0 + (sky.x1 - sky.x0) * rng();
    s.sy = sky.y0 + (sky.y1 - sky.y0) * rng() ** 1.2;
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Colour by what it is and how old: cyan-white to violet, or yellow to a deep red. Light is added, so dark = gone. */
function tone(s: Spark, clock: number, out: Float32Array, i: number): void {
  const t = Math.min(1, s.age / s.life);
  if (s.kind === "star") {
    const blink = 0.8 + 0.2 * Math.sin(clock * (1.3 + 2.4 * s.own) + s.own * 50);
    const on = Math.min(1, 0.5 + s.age) * blink * (0.45 + 0.55 * s.own);
    out.set([0.82 * on, 0.88 * on, 1 * on], i);
    return;
  }
  const fade = s.kind === "ember" ? Math.min(1, s.age * 6) * (1 - t) ** 0.7 : (1 - t) ** 1.2;
  const flick = s.kind === "ember" ? 0.7 + 0.3 * Math.sin(clock * (9 + 9 * s.own) + s.own * 90) : 1;
  const k = fade * flick * (s.size > 5 ? 0.16 : 1);
  const hot = [mix(1, 0.85, t), mix(0.78, 0.26, t), mix(0.42, 0.08, t)];
  const cold = [mix(0.62, 0.42, t), mix(0.95, 0.4, t), 1];
  for (let c = 0; c < 3; c++) out[i + c] = mix(cold[c], hot[c], s.heat) * k;
}

/** Into the instance buffer; returns how many. */
export function writeSparks(list: readonly Spark[], clock: number, out: Float32Array): number {
  list.forEach((s, n) => {
    const i = n * SPARK;
    out[i] = s.x;
    out[i + 1] = s.y;
    out[i + 2] = s.mx;
    out[i + 3] = s.my;
    out[i + 4] = s.tx;
    out[i + 5] = s.ty;
    out[i + 6] = s.kind === "star" ? 1.5 + 1.5 * s.own * s.own : s.size;
    out[i + 7] = s.size > 5 ? 1 : 0;
    tone(s, clock, out, i + 8);
    out[i + 11] = s.kind === "star" ? 0.4 : 1;
  });
  return list.length;
}
