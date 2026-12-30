/** Charlie and the Chocolate Factory: the river at the feet of the picture's garden, melted, heavy, falling behind the title. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL, RINGS, SWIRLS } from "./material";

/** It goes on flowing this long after the last thing that happened, s; then it stands, thick as it is. */
const FLOWS_S = 3.6;
const FLOW_PX = 62;

/**
 * Where it ends (right of the title; above it where `bank` is set), where the fall lands, how far the river swings out.
 * On a phone it comes from under the picture; where the title stands on the people it only lies below their feet.
 */
function shapeOf(s: SurfaceScene, k: number): { edge: number; lands: number; out: number; bank: boolean } {
  const lands = s.ink.top + s.ink.height + 6 * k;
  if (s.phone) return { edge: Math.min(s.still.top + s.still.height * 0.83, s.ink.top - 4), lands, out: 0, bank: true };
  const people = Math.min(...s.people.map((p) => p.x));
  if (people < s.ink.left + s.ink.width * 0.7) {
    const feet = Math.max(...s.people.map((p) => p.y)) + 16;
    return { edge: feet, lands: feet - 40, out: 0, bank: true };
  }
  const edge = Math.min(Math.max(s.ink.left + s.ink.width + 74 * k, s.still.left + s.still.width * 0.075), people - 24);
  return { bank: false, edge, lands, out: Math.max(120, s.still.left + s.still.width * 0.62 - edge) };
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters, toPeople } = stage;
  const k = s.ink.width / 400;
  const f = Math.max(0.62, k);
  const shape = shapeOf(s, k);
  const rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, r: 0, much: 0, id: 0 }));
  const swirls = Array.from({ length: SWIRLS }, () => ({ x: 0, y: 0, r: 1, g: 0, from: 0 }));
  const wave = { at: 0, much: 0 };
  let flow = 300 * rng();
  let pace = 1;
  let until = stage.now() + FLOWS_S;
  let ringOf = 0;
  let swirlOf = 0;
  let dip = 0;
  let sink = 0;
  let bump = 1;
  let bath = s.height * 3;

  const awake = () => (until = stage.now() + FLOWS_S);
  const inIt = (x: number, y: number) => toPeople(x, y) > 14 && (shape.bank ? y > shape.edge : x < shape.edge + shape.out * clamp((y - shape.lands) / (s.height - shape.lands), 0, 1) ** 2.1);
  const drops = (x: number, y: number, n: number, speed: number, wide: number, angle = -Math.PI / 2, spread = 0.9) =>
    bits.throw({ kind: "drop", n, x, y, wide, size: [2 * f, 8 * f], speed, angle, spread, color: [0.5, 0.29, 0.16], life: 1.5 });
  const ring = (x: number, y: number, much: number, far: number, long = 1.7) => {
    const r = rings[ringOf++ % RINGS];
    const id = ++r.id;
    Object.assign(r, { x, y });
    time.over(long, (t) => {
      if (r.id !== id) return;
      r.r = far * (1 - (1 - t) ** 1.7);
      r.much = much * (1 - t) ** 1.4 * Math.min(1, t * 12);
    });
  };
  /** One fat wave comes down the fall. */
  const roll = (much: number, delay = 0) => {
    time.over(2.3, (t) => {
      wave.at = -60 * f + (shape.lands + 330 * f) * t ** 1.25;
      wave.much = t >= 1 ? 0 : much * Math.min(1, t * 5) * Math.min(1, (1 - t) * 3);
    }, delay);
    time.after(delay + 1.55, () => drops(s.ink.left + s.ink.width * (0.2 + 0.7 * rng()), shape.lands, 5, 170 * f, 60 * k));
  };
  /** The letters' lower edges let go of some. */
  const drain = (n: number) => {
    for (let i = 0; i < n; i++) {
      const x = s.ink.left + s.ink.width * rng();
      for (let y = s.ink.top + s.ink.height; y > s.ink.top; y -= 4) {
        if (toLetters(x, y) > -1) continue;
        drops(x, y + 3, 1, 12, 1, Math.PI / 2, 0.1);
        break;
      }
    }
  };

  return {
    stroke: ({ from, to, speed }) => {
      awake();
      if (!inIt(to.x, to.y) && toLetters(to.x, to.y) > 6) return;
      const quick = Math.min(1, speed / 2600);
      field.stroke(from.x, from.y, to.x, to.y, (25 - 6 * quick) * f, 11 * f);
      if (speed > 700 && rng() < 0.16) drops(to.x, to.y, 2, 240 * f, 8, Math.atan2(to.y - from.y, to.x - from.x) - 0.5, 0.7);
    },
    click: (go, cx, cy) => {
      awake();
      const x = shape.bank ? cx : Math.min(cx, shape.edge - 20 * f + (cy > shape.lands ? 60 : 0));
      const y = Math.max(cy, shape.bank ? shape.edge + 16 : 10);
      if (go === 1) {
        // A lump falls in.
        field.press(x, y, 30 * f, 12 * f);
        ring(x, y, 17, 260 * f, 1.9);
        time.after(0.16, () => ring(x, y, 11, 170 * f));
        drops(x, y, 15, 380 * f, 16 * f);
        time.after(0.09, () => drops(x, y, 7, 250 * f, 20 * f));
      } else if (go === 2) {
        const w = swirls[swirlOf++ % SWIRLS];
        const r = 74 * f;
        Object.assign(w, { x: Math.max(x, r * 0.6), y, r, g: 0, from: stage.now() });
        ring(x, y, 6, 190 * f);
      } else {
        // The title goes under, all is smooth for a breath, then it comes up and drips.
        const mine = ++dip;
        const on = (run: (t: number) => void) => (t: number) => {
          if (dip === mine) run(t);
        };
        const { top, height, left, width } = s.ink;
        time.over(0.6, on((t) => {
          sink = t * t * (3 - 2 * t);
          bump = 1 - sink;
        }));
        time.after(0.12, () => ring(left + width / 2, top + height / 2, 10, 420 * k, 1.8));
        time.over(0.5, on((t) => {
          if (t === 0) return;
          [bath, sink] = [top - 90 * k, 0];
          bump = Math.min(1.12, 1.25 * t) - 0.12 * Math.max(0, t * 4 - 3);
        }), 1.02);
        time.after(1.05, () => ring(left + width / 2, top + height * 0.6, 12, 480 * k, 1.9));
        time.over(1.9, on((t) => (bath = t >= 1 ? s.height * 3 : top - 90 * k + (height + 130 * k) * t ** 1.15)), 1.4);
        for (const at of [1.2, 1.5, 1.9, 2.3, 2.8]) time.after(at, () => dip === mine && drain(3));
        until = stage.now() + 6;
      }
    },
    alone: (turn) => {
      awake();
      roll(turn === 1 ? 15 : 12);
      if (turn > 1) ring(s.ink.left + s.ink.width * rng(), shape.lands + 20 * f, 8, 220 * f);
    },
    step: (dt) => {
      const still = stage.now() > until;
      pace += ((still ? 0 : 1) - pace) * (1 - Math.exp(-dt * (still ? 1.5 : 2.6)));
      if (still && pace < 0.02) pace = 0;
      flow += FLOW_PX * f * pace * dt;
      for (const w of swirls) {
        if (!w.from) continue;
        const t = stage.now() - w.from;
        w.g = t < 1.1 ? 1 - (1 - t / 1.1) ** 2 : Math.min(2, 1 + Math.max(0, t - 2.2) / 3.4);
        w.y += FLOW_PX * f * pace * dt * 0.16;
        if (w.g >= 2) w.from = w.g = 0;
      }
      return pace > 0 || swirls.some((w) => w.from > 0);
    },
    values: () => ({
      uK: k, uF: f, uBank: shape.bank ? 1 : 0, uFlow: flow, uShape: [shape.edge, shape.lands, shape.out, 17 * k], uWave: [wave.at, wave.much],
      uRing: rings.flatMap((r) => [r.x, r.y, r.r, r.much]), uSwirl: swirls.flatMap((w) => [w.x, w.y, w.r, w.g]),
      uSink: sink, uBump: bump, uBath: bath,
    }),
  };
}

export const CHOCOLATE_RIVER: SurfaceSpec = {
  id: "chocolate-river", picture: "bSvUW4JQ6g4QiKvwejcfcPRd4Ke",
  people: [[0.345, 0.5], [0.345, 0.38], [0.36, 0.28], [0.39, 0.27], [0.415, 0.32], [0.45, 0.28], [0.48, 0.225], [0.53, 0.22], [0.56, 0.28], [0.6, 0.33], [0.63, 0.42], [0.64, 0.55], [0.625, 0.79], [0.36, 0.79]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uF: "float", uBank: "float", uFlow: "float", uShape: "vec4", uWave: "vec2", uRing: `vec4[${RINGS}]`, uSwirl: `vec4[${SWIRLS}]`,
    uSink: "float", uBump: "float", uBath: "float",
  },
  letters: "mine", heal: 8, rim: 0.4, alone: [0.4, 24, 35],
  area: (s) => {
    if (s.phone) return { left: 0, top: s.still.height * 0.7, width: s.width, height: s.height };
    const { edge, out, bank } = shapeOf(s, s.ink.width / 400);
    if (bank) return { left: 0, top: s.ink.top - 30, width: s.width, height: s.height };
    return { left: 0, top: 0, width: Math.max(edge + out, s.ink.left + s.ink.width + 40), height: s.height };
  },
  play,
};
