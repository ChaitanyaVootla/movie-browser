/** The arcs that burn now: each keeps its rough channel, finds a new fine path every few hundredths of a second, and gives light. */
import { between, type Point, type Rng } from "../kit";
import { drift, newChannel, newStrokes, stroke, writeBolt, type Channel, type Strokes } from "./bolt";
import type { Pool, Want } from "./flash";

export interface Arc {
  from: () => Point;
  to: () => Point;
  born: number;
  life: number;
  power: number;
  /** Thickness and forks, times normal. */
  body: number;
  fork: number;
  /** How bright the spot is where it lands (0 = none). */
  flare: number;
  /** Does it light things (false = only itself)? */
  light: boolean;
  channel: Channel;
  next: number;
  level: number;
  own: Strokes;
  a: Point;
  b: Point;
}

export function newArc(from: () => Point, to: () => Point, at: number, life: number, power: number, rng: Rng, { body = 1, fork = 2.2, flare = 0, light = true } = {}): Arc {
  return { from, to, born: at, life, power, body, fork, flare, light, channel: newChannel(rng), next: at, level: 1, own: newStrokes(), a: from(), b: to() };
}

/** 0..1 over its life: there at once, gone quickly. */
const envelope = (arc: Arc, now: number) => Math.min(1, Math.max(0, (arc.born + arc.life - now) / 0.05));

/** Finds new paths where it is time; drops the ones that went out. */
export function stepArcs(arcs: Arc[], now: number, rng: Rng): void {
  let k = 0;
  for (const arc of arcs) {
    if (now >= arc.born + arc.life) continue;
    if (now >= arc.next) {
      arc.next = now + between(rng, 0.036, 0.072);
      arc.level = between(rng, 0.72, 1);
      drift(arc.channel, rng, 0.42);
      arc.b = arc.to();
      arc.a = arc.from();
      arc.own.count = 0;
      const thick = arc.body * (0.75 + 0.5 * arc.power);
      writeBolt(arc.own, arc.a, arc.b, arc.channel, rng, { width: 0.95 * thick * arc.level, glow: 15 * thick, strength: 1, fork: arc.fork });
    } else arc.level *= 0.985;
    arcs[k++] = arc;
  }
  arcs.length = k;
}

export function writeArcs(out: Strokes, arcs: readonly Arc[], now: number): void {
  for (const arc of arcs) {
    const k = envelope(arc, now) * (0.55 + 0.45 * arc.level) * Math.min(1, 0.45 + arc.power * 0.7);
    const room = Math.min(arc.own.count, (out.data.length - out.count * 8) / 8);
    out.data.set(arc.own.data.subarray(0, room * 8), out.count * 8);
    // Between two paths its root stays on the copper, which swings away.
    const root = arc.from();
    const [mx, my, dx, dy] = [root.x - arc.a.x, root.y - arc.a.y, arc.b.x - arc.a.x, arc.b.y - arc.a.y];
    const long = dx * dx + dy * dy || 1;
    for (let i = 0; i < room; i++) {
      const at = (out.count + i) * 8;
      out.data[at + 7] *= k;
      for (const e of [at, at + 2]) {
        const t = 1 - Math.min(1, Math.max(0, ((out.data[e] - arc.a.x) * dx + (out.data[e + 1] - arc.a.y) * dy) / long));
        out.data[e] += mx * t;
        out.data[e + 1] += my * t;
      }
    }
    out.count += room;
    if (arc.flare > 0) {
      const r = Math.min(1, arc.flare);
      stroke(out, arc.b.x, arc.b.y, arc.b.x + 0.1, arc.b.y, 1.2 + 1.2 * r, 8 + 4 * r, -1, k);
      stroke(out, root.x, root.y, root.x + 0.1, root.y, 0.8 + 0.8 * r, 7 + 3 * r, -1, k * 0.8);
    }
  }
}

/** The light they would like to give, strongest first. Without their flicker: that stays in the arcs. */
export function wantsOf(arcs: readonly Arc[], now: number): Want[] {
  return arcs
    .filter((arc) => arc.light)
    // Brightest where it leaves the copper.
    .map((arc) => ({ x: arc.a.x * 0.62 + arc.b.x * 0.38, y: arc.a.y * 0.62 + arc.b.y * 0.38, w: arc.power * envelope(arc, now), land: arc.b, flare: arc.flare }))
    .sort((p, q) => q.w - p.w);
}

/** The wide glow where they land: light, so it comes from the pools the desk lets rise. */
export function writeGlows(out: Strokes, pools: readonly Pool[]): void {
  for (const p of pools) {
    const r = p.flare * p.w * p.spot;
    if (r > 0.05) stroke(out, p.land.x, p.land.y, p.land.x + 0.1, p.land.y, 1 + 2.4 * r, 12 + 34 * r, -1, Math.min(0.9, (r - 0.05) * 3));
  }
}
