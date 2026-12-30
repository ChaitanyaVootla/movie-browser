/** Into the Spider-Verse: the page is printed in four inks, and the plates do not stay in register. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_RINGS } from "./material";

/** Where the still's towers run together, in shares of it: far above its upper edge. */
const FAR = [0.47, -0.92] as const;
/** His left edge in the still. */
const HIM = 0.365;

/** Where the print is and where it ends. Exported for the test. */
export function pageOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.62, 1.35);
  const far = { x: s.still.left + FAR[0] * s.still.width, y: s.still.top + FAR[1] * s.still.height };
  // On a phone the picture is above: the page begins where it fades, and all is counted upwards.
  if (s.phone) {
    const y = s.ink.top - 4;
    return { k, far, end: y, own: true, join: [20 - y, 90 - y, 0, -1] as const, edge: [4 - y, 84 - y] as const, unit: y - far.y };
  }
  const end = s.still.left + HIM * s.still.width - 14;
  // An upright tablet shows him under the title: no page there, only the letters and what is done to them.
  const own = end > s.ink.left + s.ink.width * 0.75;
  return { k, far, end: own ? end : s.width, own, join: [end - 260 * k, end - 120 * k, 1, 0] as const, edge: own ? ([end - 190 * k, end] as const) : ([-9e3, -8e3] as const), unit: Math.hypot(end - far.x, s.height / 2 - far.y) };
}

const ease = (t: number) => t * t * (3 - 2 * t);
/** Out and back over 0..1 with a swing past the end. */
const spring = (t: number) => (1 - t) ** 2 * Math.cos(t * 15);

function play({ scene: s, field, time, rng }: Stage): Play {
  const page = pageOf(s);
  const { k } = page;
  /** Cyan, magenta, yellow, black: how far each plate is out of its place, css px, and how far it has fallen. */
  const slip = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const fall = [0, 0, 0, 0];
  const rings = Array.from({ length: MOST_RINGS }, () => ({ x: 0, y: 0, r: 0, much: 0 }));
  const bang = { x: 0, y: 0, size: 0, seed: 1 };
  let [waves, bangs, slips, apart] = [0, 0, 0, 0];

  /** Knocks the plates out by up to `px`; they swing back into register. */
  const knock = (px: number, seconds: number, turn: number, hold = 0) => {
    const me = ++slips;
    const to = [0, 2.2, 4.1, 5.2].map((a, i) => [Math.cos(turn + a) * px * (i === 3 ? 0.12 : 1), Math.sin(turn + a) * px * (i === 3 ? 0.12 : 0.62)]);
    const was = slip.map((v) => [...v]);
    const set = (much: number, old = 0) => slip.forEach((v, i) => {
      v[0] = to[i][0] * much + was[i][0] * old;
      v[1] = to[i][1] * much + was[i][1] * old;
    });
    time.over(0.11, (t) => me === slips && set(ease(t), 1 - t));
    time.over(seconds, (t) => me === slips && set(spring(t)), 0.11 + hold);
  };
  /** The page falls on: towers and dots rush past, each ink a little later than the last. */
  const drop = (far: number, seconds: number) => {
    const was = [0, 0, 0, 0];
    fall.forEach((_, i) => time.over(seconds, (t) => {
      const now = far * ease(t);
      fall[i] += now - was[i];
      was[i] = now;
    }, i * 0.045));
  };

  return {
    stroke: ({ from, to, speed }) => field.stroke(from.x, from.y, to.x, to.y, (34 + 16 * Math.min(1, speed / 1800)) * k, 10),
    click: (go, x, y) => {
      if (go === 1) {
        // Bang.
        const me = ++bangs;
        Object.assign(bang, { x, y, seed: 1 + Math.floor(rng() * 90) });
        const size = between(rng, 118, 136) * k;
        time.over(0.62, (t) => me === bangs && (bang.size = size * (1 - (1 - t) ** 3 * Math.cos(t * 13))));
        time.over(0.22, (t) => me === bangs && (bang.size = size * (1 - t * t)), 1.9);
        knock(11 * k, 0.9, rng() * 6);
      } else if (go === 2) {
        // Three rings, one of every colour, run through the page.
        for (let i = 0; i < 2; i++) {
          const r = rings[waves++ % MOST_RINGS];
          time.after(i * 0.28, () => {
            Object.assign(r, { x, y, r: 0 });
            time.over(1.5, (t) => Object.assign(r, { r: 40 + t * Math.hypot(s.width, s.height) * 0.62, much: (1 - t ** 3) * (i ? 0.75 : 1) }));
          });
        }
        knock(7 * k, 1.2, rng() * 6);
      } else {
        // All four plates fly apart while the page falls, and slam back into register.
        knock((s.phone ? 44 : 84) * k, 0.95, 3.5, 0.5);
        time.over(0.2, (t) => (apart = ease(t)), 0.03);
        time.over(0.09, (t) => (apart = 1 - t), 0.6);
        drop(1.9, 1.35);
      }
    },
    alone: (turn) => {
      drop(turn === 1 ? 0.62 : 0.45, 1.5);
      time.after(0.75, () => knock((turn === 1 ? 13 : 9) * k, 1, rng() * 6));
    },
    values: () => ({
      uK: k, uSpill: page.own && !s.phone ? 0.6 : 1, uLens: 150 * k, uPitch: (s.phone ? 7.5 : 8.6) / page.unit, uFar: [page.far.x, page.far.y, page.unit],
      uGlow: s.phone ? [s.width * 0.5, page.end, 0, -1 / 260] : [page.end, s.height * 0.62, 1 / 420, 1 / 900],
      uJoin: page.join, uEdge: page.edge, uRest: [2 * k, 1.3 * k],
      uApart: apart, uSlip: slip.flat(), uFall: fall, uRing: rings.flatMap((r) => [r.x, r.y, r.r, r.much]), uBang: [bang.x, bang.y, bang.size, bang.seed],
    }),
  };
}

export const PRINT_DOTS: SurfaceSpec = {
  id: "print-dots", picture: "o1UKhrt254nLNqNkAwdNVVKJsfF",
  people: [[0.395, 0.1], [0.4, 0.03], [0.445, 0.03], [0.445, 0.1], [0.43, 0.24], [0.47, 0.16], [0.52, 0.17], [0.535, 0.29], [0.6, 0.45], [0.64, 0.55], [0.695, 0.63], [0.69, 0.68], [0.64, 0.66], [0.6, 0.6], [0.62, 0.83], [0.6, 0.94], [0.5, 1], [0.41, 1], [0.45, 0.78], [0.455, 0.6], [0.395, 0.6], [0.362, 0.5], [0.38, 0.38], [0.405, 0.3], [0.38, 0.18]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uSpill: "float", uLens: "float", uPitch: "float", uFar: "vec3", uGlow: "vec4", uJoin: "vec4", uEdge: "vec2", uRest: "vec2", uApart: "float",
    uSlip: "vec2[4]", uFall: "float[4]", uRing: `vec4[${MOST_RINGS}]`, uBang: "vec4",
  },
  letters: "mine", heal: 2.6, rim: 0, alone: [0.6, 8, 18], follow: true,
  area: (s) => (s.phone ? { left: 0, top: s.ink.top - 120, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.max(pageOf(s).end + 20, s.ink.left + s.ink.width + 70), height: s.height }),
  play,
};
