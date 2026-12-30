/** Dexter: the foil over his face goes on over the whole dark side and is stretched over the title. It breathes with him. */
import { clamp, smoothstep } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { FOIL, MOST_STARS } from "./material";

/** Where all folds of the still run to: between his eyes. */
const FACE = [0.5, 0.36] as const;
/** The left edge of his head, a share of the still's width. */
export const HEAD = 0.24;
/** Seconds until a broken star is smooth again. */
const STAR_HEALS = 11;
const BREATH = 3.4;

interface Star {
  x: number;
  y: number;
  /** Clock when it broke, and how strong. */
  at: number;
  much: number;
  kind: number;
}

/** In, held, out: how far the foil is drawn on to the letters `t` seconds into a breath. */
export const breath = (t: number): number => (t <= 0 || t >= BREATH ? 0 : smoothstep(0, 1, t / 0.9) * (1 - smoothstep(1.5, BREATH, t)));

/** A star is there at once and goes slowly, from outside in. */
export const starLeft = (t: number): number => (t < 0 || t > STAR_HEALS ? 0 : smoothstep(0, 1, 0.35 + t / 0.09) * (1 - smoothstep(STAR_HEALS * 0.35, STAR_HEALS, t)));

/** The slit runs from the edge of the screen to just before his head, through the height that was clicked. */
export function slitOf(s: SurfaceScene, y: number): readonly [number, number, number, number] {
  const mid = clamp(y, s.ink.top + s.ink.height * 0.3, s.ink.top + s.ink.height * 0.72);
  const right = s.phone ? s.width + 24 : Math.min(s.ink.left + s.ink.width + 130, s.still.left + HEAD * s.still.width - 24);
  const tilt = (s.phone ? 0.05 : 0.07) * right;
  return [-24, mid - tilt * 0.5, right, mid + tilt * 0.5];
}

function play({ scene: s, field, time, rng, now }: Stage): Play {
  const k = clamp(s.ink.width / 490, 0.66, 1.35);
  const stars: Star[] = [];
  let inhaled = -99;
  let pressed = -99;
  const hand = { x: 0, y: 0, much: 0 };
  const slit = { line: slitOf(s, s.ink.top + s.ink.height / 2), cut: 0, gape: 0 };
  const drop = { x: 0, y: 0, r: 0, top: 0, trail: 0, bead: 0 };
  let [taut, sweep, busy] = [1, 0, false];

  const crack = (x: number, y: number, much: number, big: number) => {
    stars.push({ x, y, at: now(), much, kind: Math.floor(rng() * 5) + clamp(big, 0, 0.98) });
    if (stars.length > MOST_STARS - 1) stars.shift();
  };

  /** From end to end, one drop, and tight again. */
  const openIt = (x: number, y: number) => {
    if (busy) {
      crack(x, y, 1, 0.5);
      return;
    }
    busy = true;
    slit.line = slitOf(s, y);
    const [x0, y0, x1, y1] = slit.line;
    const right = s.ink.left + s.ink.width;
    // Beside the texts, where it can run down a long way.
    drop.x = s.phone ? Math.min(s.width - 13, right + 16) : Math.min(x1 - 34, right + 44 * k);
    const from = y0 + ((y1 - y0) * (drop.x - x0)) / (x1 - x0) + (s.phone ? 24 : 38) * k;
    const end = Math.min(s.height - 34, from + (s.phone ? 260 : 250) * k);
    time.over(0.55, (t) => (slit.cut = 1.36 * t));
    time.over(0.9, (t) => (slit.gape = 1 - (1 - t) ** 3), 0.12);
    time.over(0.7, (t) => {
      drop.bead = 1;
      drop.r = 6.6 * k * smoothstep(0, 1, t);
      drop.top = from;
      drop.y = from + 5 * k * t;
      drop.trail = t;
    }, 0.95);
    // It hangs, runs, waits a moment, runs on.
    time.over(1.7, (t) => {
      const way = 0.42 * smoothstep(0, 0.42, t) + 0.58 * smoothstep(0.52, 1, t) ** 1.4;
      drop.y = from + 5 * k + (end - from) * way;
      drop.r = 6.6 * k * (1 - 0.3 * way);
    }, 1.65);
    time.over(0.55, (t) => (slit.gape = (1 - t) ** 2), 3.5);
    time.after(4.06, () => {
      slit.cut = 0;
      // Pulled tight, it is smooth again.
      stars.length = 0;
    });
    const was = stars.map((o) => [o, o.much] as const);
    time.over(0.55, (t) => was.forEach(([o, much]) => (o.much = much * (1 - t))), 3.5);
    time.over(1.1, (t) => {
      taut = 1 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t);
      sweep = Math.sin(Math.PI * t);
    }, 3.95);
    time.over(1.5, (t) => (drop.trail = drop.bead = 1 - t), 4.1);
    time.after(5.7, () => (busy = false));
  };

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, (30 - 8 * Math.min(1, speed / 2200)) * Math.max(0.8, k), 22);
      [hand.x, hand.y, hand.much] = [to.x, to.y, 1];
      pressed = now();
    },
    click: (go, x, y) => {
      if (go === 1) {
        crack(x, y, 1, 0.25);
        time.over(0.12, (t) => field.press(x, y, 20 * k + 8 * t, 13 * t));
      } else if (go === 2) {
        // It is drawn on to the letters with a slap, and breaks in three places.
        crack(x, y, 1, 0.95);
        inhaled = now() - 0.35;
        const w = s.ink.width;
        time.after(0.09, () => crack(clamp(x + 0.3 * w, 10, s.ink.left + w), clamp(y - 34 * k, 20, s.height - 60), 0.8, 0.3));
        time.after(0.17, () => crack(Math.max(20, x - 0.28 * w), clamp(y + 40 * k, 20, s.height - 60), 0.8, 0.2));
      } else openIt(x, y);
    },
    alone: () => (inhaled = now()),
    step: (dt) => {
      const idle = now() - pressed > 0.16;
      if (idle) hand.much *= Math.exp(-dt * 3.2);
      if (hand.much < 0.01) hand.much = 0;
      const last = stars[stars.length - 1];
      return hand.much > 0 || now() - inhaled < BREATH || (last !== undefined && now() - last.at < STAR_HEALS);
    },
    values: () => {
      const list = new Array<number>(MOST_STARS * 4).fill(0);
      list.splice(0, 4, hand.x, hand.y, 0.6 * hand.much, 2.12);
      stars.forEach((o, i) => list.splice(4 + i * 4, 4, o.x, o.y, o.much * starLeft(now() - o.at), o.kind));
      const b = breath(now() - inhaled);
      return {
        uFace: [s.still.left + FACE[0] * s.still.width, s.still.top + FACE[1] * s.still.height, k, 0.85 * smoothstep(1.1, 2, now() - inhaled) * (1 - smoothstep(2, BREATH, now() - inhaled))],
        uFog: [s.phone ? s.width / 2 : s.ink.left + s.ink.width + 40 * k, s.phone ? s.still.top + s.still.height * 0.98 : s.ink.top + s.ink.height * 0.5, 74 * k],
        uTaut: taut, uSweep: sweep, uBreath: b, uCling: 0.34 + 0.8 * b,
        uSlit: slit.line, uOpen: [slit.cut, slit.gape, (s.phone ? 26 : 40) * k],
        uDrop: [drop.x, drop.y, drop.r, drop.top], uWet: [drop.trail, drop.bead],
        uStar: list,
      };
    },
  };
}

export const PLASTIC_WRAP: SurfaceSpec = {
  id: "plastic-wrap",
  picture: "nS5ZSmrX92lu1GYAlXZye1mkDfd",
  letters: "mine",
  heal: 9,
  rim: 0.16,
  alone: [0.4, 21, 32],
  follow: true,
  people: [[0.30, -0.05], [0.262, 0.16], [0.246, 0.3], [0.262, 0.42], [0.3, 0.5], [0.318, 0.72], [0.31, 0.84], [0.262, 0.96], [0.74, 0.96], [0.69, 0.84], [0.682, 0.72], [0.70, 0.5], [0.74, 0.42], [0.756, 0.3], [0.74, 0.16], [0.70, -0.05]],
  area: (s) => {
    if (s.phone) return { left: 0, top: s.ink.top - 76, width: s.width, height: s.height };
    return { left: 0, top: 0, width: s.still.left + 0.33 * s.still.width, height: s.height };
  },
  material: FOIL,
  uniforms: {
    uFace: "vec4", uFog: "vec3", uTaut: "float", uSweep: "float", uBreath: "float", uCling: "float",
    uSlit: "vec4", uOpen: "vec3", uDrop: "vec4", uWet: "vec2", uStar: `vec4[${MOST_STARS}]`,
  },
  play,
};
