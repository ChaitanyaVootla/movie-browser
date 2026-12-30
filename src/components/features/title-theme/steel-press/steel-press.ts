/** The Terminator: the end in the factory; the title stands in a huge oily press with a dying red light behind it. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { Ram } from "./ram";

/** Smoke and light go on this long after the last thing that happened, s. */
const LIVES_S = 0.7;

interface Shape {
  k: number;
  /** Upper plate's lower edge when open, lower plate's edge, right end, height of the upper front. */
  press: readonly [number, number, number, number];
  /** Eye x and y, the light's middle and width. */
  eye: readonly [number, number, number, number];
  /** 1 = there are plates; 0 = the title stands on the person, only its steel is there. */
  plates: number;
  /** On the phone the upper plate comes out of the dark between these two heights. */
  fade: readonly [number, number];
}

export function shapeOf(s: SurfaceScene): Shape {
  const { left, top, width, height } = s.ink;
  const k = width / 550;
  const eyeY = top + height * 0.17;
  const bed = top + height + 9 * k;
  if (s.phone) return { k, press: [top - 24, bed, s.width * 3, 90], eye: [s.width * 0.62, eyeY, s.width / 2, 190], plates: 1, fade: [top - 50, top - 26] };
  const people = Math.min(...s.people.map((p) => p.x));
  const right = Math.min(left + width + 62 * k, people - 48 * k);
  const plates = right > left + width + 12 * k ? 1 : 0;
  return { k, press: [top - 60 * k, bed, right, 108 * k], eye: [right + 100 * k, eyeY, left + width * 0.5, 250 * k], plates, fade: [-9, -8] };
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters, toPeople } = stage;
  const { k, press, eye, plates, fade } = shapeOf(s);
  const [open, bed, right, tall] = press;
  const { left, top, width } = s.ink;
  const size = Math.max(0.7, k);
  /** The front edge hangs a little higher than the place where it meets the title. */
  const meet = eye[1] - (eye[1] - top) * 1.13 - open;
  const shut = bed - open;
  let jolt = 0;
  let heat = 0;
  let seam = 0;
  let red = 1;
  let creak = 0;
  let flow = 30 * rng();
  let until = stage.now();
  let act = 0;
  let owed = 0;
  let shower = 0;
  /** Where the last piece of a tear ended: on the page, and on the plate, which may have moved since. */
  let tip = { x: -1, y: -1, on: 0, mark: 0 };
  let crush = 0;

  const awake = (more = LIVES_S) => (until = Math.max(until, stage.now() + more));
  const sparks = (x: number, y: number, n: number, angle: number, speed: number, spread = 0.7, wide = 4) => {
    if (onMan(x, y)) return;
    bits.throw({ kind: "spark", n, x, y, wide: wide * k, size: [1.1 * size, 3.1 * size], speed: speed * size, angle, spread, color: [1, 0.68, 0.3], life: 0.75 });
  };
  /** From the edge where steel meets steel. */
  const squeal = (n: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const x = left + width * rng();
      sparks(x, open + ram.at + 3, 4, rng() < 0.5 ? -2.7 : -0.44, speed, 0.5, 6);
    }
  };
  const steam = (x: number, y: number, n: number) =>
    bits.throw({ kind: "puff", n, x, y, wide: 26 * k, size: [7 * size, 34 * size], speed: 34, angle: -1.2, spread: 0.7, color: [0.3, 0.17, 0.17], life: 1.7 });
  const oil = (x: number) =>
    bits.throw({ kind: "drop", n: 1, x, y: open + ram.at + 2, wide: 1, size: [1.8 * size, 3 * size], speed: 4, angle: Math.PI / 2, spread: 0.1, color: [0.13, 0.12, 0.13], life: 1.4 });
  const ram = new Ram(plates ? meet : 9 * k, 11 * k, (speed) => {
    const hard = clamp(speed / 700, 0, 1);
    jolt = Math.max(jolt, 1 + 4 * hard);
    creak = Math.max(creak, 0.35 + 0.5 * hard);
    heat = Math.max(heat, 0.1 + 0.3 * hard);
    squeal(3 + Math.round(9 * hard), 240 + 380 * hard);
  });
  bits.floor = plates ? (x) => (x < right ? bed + 4 * k : Infinity) : () => Infinity;

  /** What is steel here: 0 nothing, 1 the upper plate, 2 the lower one, 3 the title. */
  const what = (x: number, y: number) => {
    if (toLetters(x, y) < 11 * size) return 3;
    if (!plates || x > right) return 0;
    if (y > bed) return 2;
    return y < open + ram.at && y > open + ram.at - tall ? 1 : 0;
  };
  /** The man is never touched; on the phone the plate begins below him, out of the dark. */
  const onMan = (x: number, y: number) => (s.phone ? y < fade[0] + 6 : toPeople(x, y) < 8);
  /** Marks on the upper plate go up and down with it. */
  const lies = (y: number, on: number) => (on === 1 ? y - ram.at : y);

  return {
    stroke: ({ from, to, speed }) => {
      awake();
      const on = what(to.x, to.y);
      if (on !== 2 && (!onMan(to.x, to.y) || on === 3)) ram.drag((to.y - from.y) * 1.05);
      if (!on || (on !== 3 && onMan(to.x, to.y))) return;
      // Something hard is drawn over it: it tears the steel, and the tear glows.
      const quick = Math.min(1, speed / 1800);
      const goesOn = tip.on === on && Math.hypot(tip.x - from.x, tip.y - from.y) < 2;
      const mark = lies(to.y, on);
      field.stroke(from.x, goesOn ? tip.mark : lies(from.y, on), to.x, mark, (7 + 5 * quick) * size * (on === 3 ? 0.8 : 1), 5 + 5 * quick);
      tip = { x: to.x, y: to.y, on, mark };
      owed += Math.hypot(to.x - from.x, to.y - from.y);
      if (on === 3) heat = Math.min(0.5, heat + 0.02);
      if (owed < 22) return;
      owed = 0;
      sparks(to.x, to.y, 2 + Math.round(4 * quick), Math.atan2(to.y - from.y, to.x - from.x), 180 + 420 * quick, 0.75);
    },
    click: (go, x, y) => {
      awake(2.2);
      const on = what(x, y);
      const mine = ++act;
      if (on) {
        // A blow: a glowing dent where it hit.
        time.over(0.18, (t) => field.press(x, lies(y, on), (9 + 13 * t) * size, 6 + 3 * t));
      }
      sparks(x, y, 14, -Math.PI / 2, 420, 1.5);
      if (go === 1) {
        // It drops on to the title and springs back.
        ram.run({ to: meet + 4 * k, pace: 1150, stay: 0.32 }, { to: 0, pace: 120 });
        time.after(0.55, () => plates && steam(right - 30 * k, open + ram.at, 7));
      } else if (go === 2) {
        // It presses, and the title holds: it screams, throws sparks and gets hot.
        ram.run({ to: meet + 10 * k, pace: 620, stay: 1.35 }, { to: 0, pace: 90, then: () => (creak = 0) });
        time.over(1.7, (t) => {
          if (act !== mine) return;
          shower = t < 1 ? 1 : 0;
          creak = 0.9 * (1 - t);
          heat = Math.max(heat, 0.78 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (t < 1 ? 1 : 0));
        }, plates ? 0.12 : 0);
        time.after(1.9, () => plates && steam(right - 40 * k, open + ram.at, 9));
      } else {
        // It shuts. The light goes out. Then the plates part again and the title is still there, red-hot.
        const on3 = (run: (t: number) => void) => (t = 0) => {
          if (act === mine) run(t);
        };
        awake(6.4);
        ram.run(
          { to: meet, pace: 420 },
          { to: shut, pace: 230, jerks: 6, stay: 0.5, then: () => {
            jolt = 7;
            seam = 1;
            heat = 1;
            for (let i = 0; i < 9; i++) sparks(left + width * rng(), bed, 5, rng() < 0.5 ? -2.95 : -0.2, 560, 0.35, 10);
          } },
          { to: meet - 6 * k, pace: 300 },
          { to: 0, pace: 80 },
        );
        time.over(1.05, on3((t) => {
          crush = 0.16 * t * t;
          shower = t < 1 ? 2 : 0;
          creak = 0.8 * t;
          heat = Math.max(heat, t);
          if (!plates) red = 1 - 0.75 * t;
        }), 0.25);
        time.over(1.6, on3((t) => (crush = 0.16 * (1 - t) ** 2)), 1.75);
        time.after(1.2, on3(() => (red = 0)));
        // The light comes on again as an old lamp does.
        for (const [at, much] of [[2.15, 0.5], [2.3, 0.12], [2.65, 0.75], [2.8, 0.4]] as const) time.after(at, on3(() => (red = much)));
        time.over(1.3, on3((t) => (red = 0.4 + 0.6 * t)), 2.9);
        time.after(2.1, on3(() => plates && steam(right - 60 * k, bed - 20 * k, 12)));
      }
    },
    alone: () => {
      // It comes down a hand's width by itself, in jerks, stops with a jolt, thinks better of it.
      awake(4.2);
      ram.run({ to: Math.min(34 * k, meet - 4), pace: 30, jerks: 2.4, stay: 0.7, then: () => {
        jolt = 1.6;
        oil(left + width * 0.62);
      } }, { to: 0, pace: 24 });
      time.after(0.5, () => oil(left + width * 0.17));
      time.after(2.3, () => plates && steam(right - 26 * k, open + 14 * k, 6));
      if (!plates) time.over(1.6, (t) => (heat = 0.5 * Math.sin(t * Math.PI)));
    },
    step: (dt) => {
      const goes = ram.step(dt);
      const fast = Math.exp(-dt * 8);
      jolt = jolt < 0.04 ? 0 : jolt * fast;
      if (!shower) creak = creak < 0.02 ? 0 : creak * Math.exp(-dt * 5);
      const pressed = ram.load > 1.5 * k && ram.at < shut - 1;
      if (pressed && shower) squeal(rng() < dt * 40 * shower ? 2 : 0, 520);
      else if (pressed && rng() < dt * 9) squeal(1, 300);
      // Steel cools fast while it is bright and slowly while it is dark.
      if (ram.at < shut - 1) heat = heat < 0.012 ? 0 : heat - dt * (0.1 + 0.2 * heat * heat);
      seam = seam < 0.01 ? 0 : seam * Math.exp(-dt * 6);
      const lives = goes || stage.now() < until || heat > 0 || jolt > 0 || seam > 0;
      if (lives) flow += dt;
      return lives;
    },
    values: () => ({
      uK: k, uPress: press, uDown: plates ? ram.at + jolt * Math.sin(flow * 74) * 0.7 : 0, uEye: eye, uPlates: plates, uFade: fade,
      uPosts: [right - 27 * k, eye[0] + (right - 27 * k - 14 * k - eye[0]) * 0.62, 14 * k, plates && !s.phone ? 1 : 0],
      uRams: [left + width * 0.2, left + width * 0.74, 33 * k],
      uSquash: clamp(ram.load * 0.0045 / k, 0, 0.055) + crush, uHeat: heat, uRed: red, uCreak: creak, uJolt: jolt * Math.sin(flow * 74 + 1.4) * 0.5, uSeam: seam, uFlow: flow,
    }),
  };
}

export const STEEL_PRESS: SurfaceSpec = {
  id: "steel-press", picture: "ffdqHMWkh1h9MABwIfbfRJhgFW6",
  people: [
    [0.238, 1.02], [0.24, 0.8], [0.26, 0.66], [0.272, 0.58], [0.275, 0.14], [0.372, 0.14], [0.376, 0.4], [0.412, 0.32], [0.4, 0.05], [0.44, -0.02], [0.58, -0.02],
    [0.598, 0.1], [0.575, 0.36], [0.66, 0.42], [0.7, 0.54], [0.75, 0.62], [0.755, 0.75], [0.76, 1.02],
  ],
  material: MATERIAL,
  uniforms: {
    uK: "float", uPress: "vec4", uDown: "float", uEye: "vec4", uPlates: "float", uFade: "vec2", uPosts: "vec4", uRams: "vec3", uSquash: "float", uHeat: "float",
    uRed: "float", uCreak: "float", uJolt: "float", uSeam: "float", uFlow: "float",
  },
  letters: "mine", heal: 8, rim: 0.3, alone: [0.4, 21, 33],
  area: (s) => {
    const { k, press, plates } = shapeOf(s);
    if (s.phone) return { left: 0, top: Math.max(0, press[0] - 60), width: s.width, height: s.height };
    if (!plates) return { left: 0, top: Math.max(0, s.ink.top - 120), width: Math.min(s.width, s.ink.left + s.ink.width + 120), height: s.ink.height + 220 };
    return { left: 0, top: 0, width: press[2] + 130 * k, height: s.height };
  },
  play,
};
