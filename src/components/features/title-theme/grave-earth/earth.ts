/** Buried alive: the title lies in a wall of earth, and somebody knocks from inside. */
import { clamp, type Rect } from "../kit";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { EARTH, BODIES, FLYING, HIGH, MOST_BLOWS } from "./earth.glsl";
import { bakeGround, packBodies } from "./ground/bake-ground";
import { Loose } from "./ground/loose";
import { FIRST_UNIT, type OwnGl } from "./ground/own-gl";
import { earth } from "./soil";

const DUST = [0.86, 0.68, 0.48] as const;
const UP = -Math.PI / 2;
const ease = (k: number) => k * k * (3 - 2 * k);

/** Shares of the still: the left edge of its band of light. */
const [BAND_TOP, BAND_LOW] = [{ u: 0.232, v: 0 }, { u: 0.606, v: 0.96 }];

/** Where the earth ends: a point and the direction into the earth. */
export function lineOf(s: SurfaceScene): readonly [number, number, number, number] {
  if (s.phone) return [0, s.still.top + s.still.height * 0.74, 0, 1];
  const [ax, ay] = [s.still.left + BAND_TOP.u * s.still.width, s.still.top + BAND_TOP.v * s.still.height];
  const [bx, by] = [s.still.left + BAND_LOW.u * s.still.width, s.still.top + BAND_LOW.v * s.still.height];
  const long = Math.hypot(bx - ax, by - ay);
  return [ax, ay, -(by - ay) / long, (bx - ax) / long];
}

export function areaOf(s: SurfaceScene): Rect {
  if (s.phone) {
    const top = Math.max(0, s.still.top + s.still.height * 0.55);
    return { left: 0, top, width: s.width, height: s.height - top };
  }
  const right = Math.max(s.still.left + BAND_LOW.u * s.still.width, s.ink.left + s.ink.width + 60);
  return { left: 0, top: 0, width: Math.min(s.width, right), height: s.height };
}

interface Blow { x: number; y: number; r: number; most: number; at: number }

function play({ scene: s, field, bits, time, rng, now }: Stage, own: OwnGl | null): Play {
  const size = s.phone ? 0.72 : clamp(s.height / 540, 0.85, 1.3);
  if (own) bakeGround(own, areaOf(s), { high: HIGH, glsl: BODIES, bodies: packBodies(earth(rng, areaOf(s), s.ink, size)) }, FIRST_UNIT, "grave-earth");
  const loose = new Loose(own, areaOf(s), rng, { fall: 1150, back: 900, drag: 0.5, rub: 2.4, glsl: FLYING, sun: [0.62, -0.5, 0.6], light: [1.25, 1.02, 0.68], shade: [0.27, 0.16, 0.09] }, BODIES, FIRST_UNIT + 1, "grave-earth");
  const line = lineOf(s);
  let [rise, open, bury, front] = [0, 0, 1, 2];
  let busyUntil = -1;
  const blows: Blow[] = [];
  const shake = { from: -9, much: 0 };

  /** How high a hit stands after `t` s: up at once, falls back, stays as broken ground, sinks. */
  const heightOf = (b: Blow, t: number) => {
    if (t < 0) return 0;
    const up = Math.min(1, t / 0.055);
    const fall = 0.42 + 0.58 * Math.exp(-t * 9) * Math.cos(t * 26);
    return b.most * up * fall * (1 - ease(clamp((t - 1.6) / 4.2, 0, 1)));
  };
  const crumbs = (x: number, y: number, n: number, wide: number, speed: number, big = 6) => {
    const go = (share: number) => loose.fling({ n: Math.round(n * share), x, y, wide, r: [0.9 * size, big * 1.5 * size], speed, angle: UP, spread: 2, out: speed * 0.7, tone: [0.05, 0.48], life: 2.4 });
    go(0.6);
    time.after(0.09, () => go(0.4));
  };
  const dust = (x: number, y: number, n: number, wide: number, big = 46) => {
    bits.throw({ kind: "puff", n: Math.ceil(n / 2), x, y, wide, size: [9 * size, big * size], speed: 70, angle: UP, spread: 2.4, color: DUST, life: 1.5 });
    time.after(0.1, () => bits.throw({ kind: "puff", n: Math.floor(n / 2), x, y, wide: wide * 1.4, size: [7 * size, big * 0.8 * size], speed: 46, angle: UP, spread: 3, color: DUST, life: 2 }));
  };
  /** Soil that runs down from the top edge for a while. */
  const trickle = (x: number, seconds: number, wide: number, much = 1) => {
    for (let t = 0; t < seconds; t += 0.07) {
      time.after(t, () => loose.fling({ n: Math.ceil(3 * much), x, y: -6, wide, tall: 4, r: [0.7, 3.6 * size], speed: 60, angle: Math.PI / 2, spread: 0.4, out: 20, tone: [0.05, 0.48], life: 2 }));
    }
  };
  const hit = (x: number, y: number, r: number, most: number) => {
    if (blows.length >= MOST_BLOWS) blows.splice(0, 1);
    blows.push({ x, y, r: r * size, most: most * size, at: now() });
    Object.assign(shake, { from: now(), much: most * 0.09 });
    crumbs(x, y, (22 + most) * (s.phone ? 1.5 : 1), r * 0.45 * size, 190 + most * 9);
    dust(x, y, 8, r * 0.4 * size);
    busyUntil = Math.max(busyUntil, now() + 6);
  };
  const middle = (share: number, low = 0.45) => [s.ink.left + s.ink.width * share, s.ink.top + s.ink.height * low] as const;

  const out = () => {
    const [cx, cy] = middle(0.5, 0.42);
    const [r0, o0] = [rise, open];
    [0.16, 0.8, 0.45].forEach((u, i) => time.after(i * 0.24, () => hit(...middle(u, 0.5), 92, 20 + i * 4)));
    time.after(0.86, () => {
      crumbs(cx, cy, 170, s.ink.width * 0.5, 430, 11);
      dust(cx, cy, 26, s.ink.width * 0.5, 84);
      blows.forEach((b) => (b.at = Math.min(b.at, now() - 2)));
      Object.assign(shake, { from: now(), much: 3 });
    });
    time.over(0.34, (k) => {
      const e = 1 - (1 - k) ** 3;
      [rise, open] = [Math.max(r0, e), Math.max(o0, e)];
      bury = 1 - e;
    }, 0.86);
    // The earth comes back from above.
    time.after(3.1, () => trickle(s.ink.left + s.ink.width * 0.5, 2.9, s.ink.width * 0.55, 1.6));
    time.over(3, (k) => (front = -0.1 + 1.3 * k), 3.4);
    time.over(0.01, () => ([front, bury] = [-0.1, 1]), 3.35);
    time.over(2.6, (k) => ([rise, open] = [1 - ease(k), 1 - ease(k)]), 3.7);
    busyUntil = now() + 8;
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      const fast = Math.min(1, speed / 2000);
      field.stroke(from.x, from.y, to.x, to.y, (22 + 9 * fast) * size, 13);
      if (way % 42 < 15) crumbs(to.x, to.y, 4 + 5 * fast, 16 * size, 130 + 240 * fast, 5);
      if (way % 130 < 15) dust(to.x, to.y, 3, 18 * size, 30);
    },
    click: (go, x, y) => {
      if (go === 1) hit(x, y, 96, 24);
      else if (go === 2) {
        hit(x, y, 120, 26);
        time.after(0.26, () => hit(x + (rng() - 0.5) * 90 * size, y + (rng() - 0.5) * 60 * size, 104, 30));
      } else out();
    },
    alone: (turn) => {
      // Two knocks, a pause, a third one: somebody is in there.
      const at = turn === 1 ? 0.62 : 0.1 + 0.8 * rng();
      hit(...middle(at, 0.4), 112, 25);
      time.after(0.42, () => hit(...middle(at + 0.02, 0.42), 124, 32));
      time.after(0.5, () => trickle(middle(at)[0], 1.1, 50 * size));
    },
    step: (dt) => loose.step(dt) || now() < busyUntil,
    values: () => {
      loose.draw();
      const t = now();
      const k = shake.much * Math.exp(-(t - shake.from) * 11);
      return {
        uLine: line, uKeep: s.ink.left + s.ink.width + 40 * size, uTop: 23 * (s.phone ? 0.92 : 1), uRise: rise, uOpen: open, uBury: bury, uFront: front,
        uShake: k > 0.05 ? [Math.sin(t * 71) * k, Math.cos(t * 53) * k] : [0, 0],
        uBlows: Array.from({ length: MOST_BLOWS }, (_, i) => blows[i]).flatMap((b) => (b ? [b.x, b.y, b.r, heightOf(b, t - b.at)] : [0, 0, 1, 0])),
      };
    },
  };
}

export const graveEarth = (own: () => OwnGl | null): SurfaceSpec => ({
  id: "grave-earth",
  picture: "k1aoe8vcQV2WAboKxgy0s44Vrfb",
  letters: "mine",
  people: [[0.655, 0.09], [0.69, 0.02], [0.735, 0.005], [0.79, 0.1], [0.86, 0.33], [0.905, 0.53], [0.86, 0.58], [0.87, 0.98], [0.6, 0.98], [0.67, 0.78], [0.7, 0.6], [0.69, 0.42], [0.72, 0.3], [0.67, 0.21]],
  material: EARTH,
  uniforms: { uLine: "vec4", uKeep: "float", uBlows: `vec4[${MOST_BLOWS}]`, uRise: "float", uOpen: "float", uBury: "float", uFront: "float", uShake: "vec2", uTop: "float" },
  heal: 14,
  rim: 0.34,
  alone: [0.5, 23, 34],
  area: areaOf,
  play: (stage) => play(stage, own()),
});
