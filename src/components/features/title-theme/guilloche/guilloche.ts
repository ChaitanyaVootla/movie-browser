/** Catch Me If You Can: the picture's two arrows run on under the title as fine engraving; the hand plucks its lines, clicks forge the title. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { MOST_TUGS, Tugs } from "./tugs";

const ease = (t: number) => t * t * (3 - 2 * t);
const outBack = (t: number) => 1 - (1 - t) ** 3 * (1 - 1.6 * t);

function play({ scene: s, field, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 360, 0.62, 1.15);
  const tugs = new Tugs(50 * k);
  const { still, ink, phone } = s;
  const u = (v: number) => still.left + v * still.width;
  const v = (w: number) => still.top + w * still.height;
  // The picture's arrows, measured on it: shaft, head, tip. On a wide page both go on under the two lines of the title.
  const pale = { c: v(0.3135), h: 0.0805 * still.height };
  const dark = { c: v(0.472), h: 0.078 * still.height };
  const line = (from: number, to: number) => ({ c: ink.top + ((from + to) / 2) * ink.height, h: ((to - from) / 2) * ink.height });
  const [one, two] = phone ? [pale, dark] : [line(0.02, 0.5), line(0.5, 0.985)];
  const head = 0.13 * still.width;
  const tip = phone ? u(0.01) : Math.max(4, ink.left - 42);

  const below = s.texts.filter((r) => r.top > ink.top + ink.height * 0.8);
  const text = [Math.min(s.height, ...below.map((r) => r.top)), Math.max(ink.left + ink.width, ...below.map((r) => r.left + r.width)), !phone && ink.left + ink.width > u(0.42) ? 1 : 0];

  const flow = { pale: 0, dark: 0 };
  const run = { at: 0, much: 0, back: 0, low: 0 };
  const ring = { x: 0, y: 0, r: 0, much: 0 };
  const seals = [0, 1, 2].map(() => ({ x: 0, y: 0, r: 0, turn: 0, drawn: 0, ink: 0 }));
  const print = { x: ink.left, y: ink.top, r: 9999, to: 0, was: 0 };
  const fork = { a: [0, 0], b: [0, 0], c: [0, 0], much: 0 };
  let turn = 0;
  let turns = 0;
  let printing = 0;

  const forge = (x: number, y: number, to: number, took: number) => {
    const mine = ++printing;
    Object.assign(print, { x, y, r: 0, was: print.to, to });
    const far = Math.max(Math.abs(x - ink.left), Math.abs(x - ink.left - ink.width)) + Math.abs(y - ink.top) + ink.height;
    time.over(took, (t) => {
      if (mine === printing) print.r = far * t;
    });
    return mine;
  };
  const engrave = (i: number, x: number, y: number, r: number, stays: number) => {
    const seal = seals[i];
    const begun = seal.turn;
    Object.assign(seal, { x, y, ink: 1, drawn: 0 });
    const mine = (seal.r = r + rng() * 0.01);
    time.over(1.1, (t) => {
      if (seal.r !== mine) return;
      seal.drawn = Math.min(1, t * 1.8);
      seal.turn = begun + (i % 2 ? -1 : 1) * 1.5 * (1 - (1 - t) ** 3);
    });
    time.over(1.2, (t) => {
      if (seal.r === mine) seal.ink = 1 - ease(t);
    }, stays);
  };
  const shock = (x: number, y: number, much: number, far: number) => {
    Object.assign(ring, { x, y });
    time.over(1.1, (t) => {
      ring.r = far * outBack(t) * 0.98;
      ring.much = much * (1 - t) ** 1.5 * Math.cos(t * 9);
    });
  };
  const chase = (way: number, took: number, swing: number) => {
    const from = { ...flow };
    time.over(took, (t) => {
      flow.pale = from.pale + way * ease(t);
      flow.dark = from.dark + way * ease(t);
      const bump = Math.sin(Math.PI * t) ** 0.5 * swing;
      run.at = u(0.45) - t * (u(0.45) + 120);
      run.back = -120 + t * (u(0.45) + 120);
      run.much = run.low = t >= 1 ? 0 : bump;
    });
  };
  const spin = (by: number, took: number) => {
    const from = turns;
    turns += by;
    time.over(took, (t) => (turn = from + by * (1 - (1 - t) ** 3)));
  };

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, 34 * k, 10);
      tugs.pull(from, to, (17 + 13 * Math.min(1, speed / 1800)) * k);
    },
    click: (go, x, y) => {
      if (go < 3) {
        engrave(go - 1, x, y, (go === 1 ? 104 : 128) * k, 5);
        shock(x, y, 26 * k, 300 * k);
        const mine = forge(x, y, go, 0.55);
        time.after(5.4, () => {
          if (mine === printing) forge(ink.left, ink.top + ink.height, 0, 0.7);
        });
        return;
      }
      // Three titles at once: they run from each other like the arrows, then all of them are the one.
      printing++;
      shock(x, y, 40 * k, 900 * k);
      engrave(2, x, y, 190 * k, 1.5);
      chase(620 * k, 1.9, 9 * k);
      spin(1.6, 2.4);
      const far = phone ? 34 : 74 * k;
      time.over(1.5, (t) => {
        const out = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8 * (t >= 1 ? 0 : 1);
        const beat = Math.sin(t * Math.PI * 3);
        // One runs along the arrow, one up, the real one trembles between them.
        fork.a = [far * out * (0.5 + 0.5 * beat), -ink.height * 0.68 * out];
        fork.b = phone ? [-far * out * beat, ink.height * 0.2 * out] : [(ink.width * 1.06 + far * 0.4 * beat) * out, -ink.height * 0.04 * out];
        fork.c = [far * out * 0.12 * beat, 0];
        fork.much = t >= 1 ? 0 : 1;
      });
      time.after(1.46, () => {
        Object.assign(print, { x: ink.left + ink.width / 2, y: ink.top + ink.height / 2, r: 9999, was: 0, to: 0 });
        shock(ink.left + ink.width / 2, ink.top + ink.height / 2, 18 * k, 420 * k);
      });
      for (const i of [0, 1]) seals[i].ink = Math.min(seals[i].ink, 0.0);
    },
    alone: (n) => {
      chase((n % 2 ? 1 : -1) * 236 * k, 3.2, 6 * k);
      spin(n % 2 ? 0.52 : -0.52, 3.4);
    },
    step: (dt) => tugs.step(dt),
    values: () => ({
      uTug: tugs.numbers(), uTurn: turn, uRing: [ring.x, ring.y, ring.r, ring.much],
      uRose: [u(0.52), v(0.36), (phone ? 0.62 : 0.5) * still.width],
      uText: text,
      uBend: [ink.left + ink.width, Math.max(ink.left + ink.width + 40, u(0.2))],
      uPale: [one.c, one.h, pale.c, pale.h], uPaleHead: [u(0.335), u(0.457), 0.157 * still.height],
      uDark: [two.c, two.h, dark.c, dark.h], uDarkHead: [tip + head, tip, 0.15 * still.height],
      uFlow: [flow.pale, flow.dark], uRun: [run.at, run.much, run.back, run.low],
      uSeal: seals.flatMap((a) => [a.x, a.y, a.r, a.turn]), uSealInk: seals.flatMap((a) => [a.drawn, a.ink]),
      uPrint: [print.x, print.y, print.r, print.to], uWas: print.was,
      uFork: [...fork.a, 0, fork.much], uForkTo: [...fork.b, ...fork.c],
    }),
  };
}

export const GUILLOCHE: SurfaceSpec = {
  id: "guilloche", picture: "tMR4r33ukEoyfnxkkNnZ848BG9x",
// Traced on this still: the engraving ends at them.
  people: [
    [0.543, 0.026], [0.571, 0.029], [0.59, 0.043], [0.602, 0.065], [0.61, 0.099], [0.615, 0.182], [0.635, 0.193], [0.645, 0.207], [0.64, 0.226], [0.624, 0.24],
    [0.624, 0.271], [0.602, 0.335], [0.602, 0.396], [0.609, 0.401], [0.616, 0.438], [0.626, 0.457], [0.665, 0.493], [0.684, 0.522], [0.7, 0.49], [0.709, 0.47],
    [0.741, 0.438], [0.754, 0.424], [0.777, 0.413], [0.79, 0.404], [0.804, 0.349], [0.798, 0.299], [0.788, 0.288], [0.779, 0.229], [0.785, 0.215], [0.777, 0.162],
    [0.779, 0.132], [0.787, 0.093], [0.801, 0.076], [0.816, 0.06], [0.849, 0.046], [0.888, 0.062], [0.905, 0.079], [0.926, 0.149], [0.927, 0.193], [0.926, 0.235],
    [0.916, 0.293], [0.905, 0.307], [0.901, 0.349], [0.891, 0.374], [0.891, 0.393], [0.902, 0.46], [0.941, 0.482], [0.951, 0.501], [0.984, 0.518], [0.999, 0.574],
    [1.03, 0.7], [1.03, 1.03], [0.396, 1.03], [0.396, 0.988], [0.382, 0.954], [0.377, 0.907], [0.349, 0.921], [0.326, 0.921], [0.298, 0.899], [0.29, 0.854],
    [0.29, 0.812], [0.296, 0.79], [0.316, 0.768], [0.334, 0.724], [0.352, 0.696], [0.362, 0.688], [0.409, 0.565], [0.437, 0.524], [0.479, 0.501], [0.509, 0.449],
    [0.51, 0.435], [0.501, 0.418], [0.487, 0.349], [0.482, 0.307], [0.482, 0.251], [0.463, 0.246], [0.474, 0.229], [0.441, 0.201], [0.477, 0.179], [0.479, 0.149],
    [0.493, 0.076], [0.505, 0.038],
  ],
  material: MATERIAL,
  uniforms: {
    uTug: `vec4[${MOST_TUGS}]`, uTurn: "float", uRing: "vec4", uRose: "vec3", uBend: "vec2", uText: "vec3", uPale: "vec4", uPaleHead: "vec3", uDark: "vec4",
    uDarkHead: "vec3", uFlow: "vec2", uRun: "vec4", uSeal: "vec4[3]", uSealInk: "vec2[3]", uPrint: "vec4", uWas: "float", uFork: "vec4", uForkTo: "vec4",
  },
  letters: "mine", heal: 3.2, rim: 0, alone: [0.4, 9, 20], follow: true, play,
};
