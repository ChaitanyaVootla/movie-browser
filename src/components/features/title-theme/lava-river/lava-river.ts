/** Revenge of the Sith: the volcano planet; a slow river of lava comes out of the still's red smoke and runs past under the title. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Lumps, MOST_LUMPS } from "./lumps";
import { MATERIAL } from "./material";

/** It goes on running this long after the last thing that happened, s. */
const RUNS_S = 2.2;

interface Shape {
  k: number;
  /** Horizon, from there to the lower end, the point everything runs to, right end of the land. */
  hor: readonly [number, number, number, number];
  /** Plates: how wide and how deep. */
  grid: readonly [number, number];
  /** The current: x far away and near to us, its width there (in k), how far below the horizon it runs along the far shore. */
  river: readonly [number, number, number, number];
  /** Where a fountain has room beside the texts: x, how far down the river (0 .. 1), how high (0 = nowhere). */
  jet: readonly [number, number, number];
  /** 1 = beside the title there is room. */
  side: number;
}

export function shapeOf(s: SurfaceScene): Shape {
  const { left, top, width, height } = s.ink;
  const k = s.phone ? width / 400 : width / 550;
  const horizon = top + height - 14 * k;
  const deep = Math.max(120, s.height - horizon);
  const right = left + width;
  if (s.phone) return { k, hor: [horizon, deep, s.width * 0.6, s.width + 200], grid: [2.5, deep * 3.4], river: [s.width * 0.82, s.width * 0.9, 74, 27 * k], jet: [s.width * 0.86, 0.95, 118], side: 0 };
  const people = Math.min(...s.people.map((p) => p.x));
  const end = people - 8;
  const side = end > right + 90 * k ? 1 : 0;
  return {
    k, hor: [horizon, deep, side ? (right + end) / 2 : end * 0.8, end], grid: [2.1, deep * 3.6], side, jet: side ? [right + (end - right) * 0.44, 0.5, 285] : [end * 0.6, 0.6, 0],
    river: side ? [end - 70 * k, right + (end - right) * 0.32, 104, 29 * k] : [end * 0.7, end * 0.75, 40, 29 * k],
  };
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters, toPeople } = stage;
  const { k, hor, grid, river, jet: place, side } = shapeOf(s);
  const [horizon, deep, , end] = hor;
  const size = Math.max(0.68, k);
  const shore = horizon + 20 * k;
  const foot = Math.min(s.height, horizon + deep) - 26;
  let flow = 20 + 30 * rng();
  let pace = 0;
  let until = stage.now();
  let blaze = 0;
  let warm = 0;
  let act = 0;
  let owed = 0;
  let spouts = 0;
  const surge = { at: 0, much: 0 };
  const jet = { x: place[0], y: horizon + deep * place[1], high: 0, wide: 0 };

  const awake = (more = RUNS_S) => (until = Math.max(until, stage.now() + more));
  /** Things are smaller far away. */
  const near = (y: number) => clamp((y - horizon) / deep, 0.12, 1);
  const onLand = (x: number, y: number) => y > shore && x < end - 14 * k && toPeople(x, y) > 14;
  const embers = (x: number, y: number, n: number, speed: number, spread: number, wide = 10) => {
    if (toPeople(x, y) < 8) return;
    bits.throw({ kind: "spark", n, x, y, wide: wide * k, size: [0.8 * size, 2.6 * size], speed: speed * size, angle: -Math.PI / 2, spread, color: [1, 0.55, 0.18], life: 1.15 });
  };
  const breaks = (x: number, y: number, r: number, much = 9) => {
    if (onLand(x, y)) field.press(x, y, r * (0.35 + 0.65 * near(y)) * size, much);
  };
  const lumps = new Lumps(rng, size, end, (l) => {
    if (l.r > 4 * size) breaks(l.x, Math.max(l.y, shore + 4), 9 + l.r * 1.2, 5.5);
    if (l.r > 7 * size) embers(l.x, l.y, 3, 170, 0.9, 4);
  });
  /** A thick splash out of the river. */
  const splash = (x: number, y: number, n: number, high: number, r: readonly [number, number]) => {
    const m = 0.55 + 0.45 * near(y);
    lumps.throw(x, y, n, high * m, 0.42, [r[0] * m, r[1] * m]);
    embers(x, y, 12, 420, 0.75);
  };
  /** A short thick spout there. */
  const spout = (x: number, y: number, high: number, secs: number) => {
    const mine = act;
    const m = (0.45 + 0.55 * near(y)) * size;
    time.over(secs, (t) => {
      if (act !== mine) return;
      Object.assign(jet, { x, y: y + 5 * m, wide: 34 * m, high: t >= 1 ? 0 : high * m * Math.sin(Math.PI * Math.min(1, t) ** 0.62) });
    });
  };
  /** The place in the river that belongs to a place on the page. */
  const down = (x: number, y: number) => ({ x: clamp(x, 14, end - 34 * k), y: y > shore + 12 * k ? Math.min(y, foot) : shore + 34 * k });

  return {
    stroke: ({ from, to, speed }) => {
      awake();
      const quick = Math.min(1, speed / 1900);
      owed += Math.hypot(to.x - from.x, to.y - from.y);
      const often = owed > (onLand(to.x, to.y) ? 46 : 30) * k;
      if (often) owed = 0;
      if (!onLand(to.x, to.y)) {
        // Above the river: the letters get hot where the hand goes, and the lava below leaps up to it.
        if (toLetters(to.x, to.y) < 24) {
          field.stroke(from.x, from.y, to.x, to.y, 24 * size, 8);
          warm = Math.min(1, warm + 0.1);
        }
        if (to.y > shore || to.x > end - 30 * k) return;
        const y = shore + (20 + 26 * rng()) * k;
        field.stroke(from.x, y, to.x, y, 15 * size, 9);
        if (!often) return;
        lumps.throw(to.x, y, 1 + Math.round(quick), Math.min(230 * k, y - to.y + 26 * k), 0.14, [2.5, 9]);
        embers(to.x, y, 3 + Math.round(4 * quick), 330 + 200 * quick, 0.5);
        return;
      }
      const n = near(to.y);
      field.stroke(from.x, from.y, to.x, to.y, (13 + 25 * n) * size * (1 - 0.15 * quick), 9);
      if (!often) return;
      embers(to.x, to.y, 2 + Math.round(4 * quick), 190 + 240 * quick, 0.8);
      if (quick > 0.2) {
        lumps.throw(to.x, to.y, 1 + Math.round(quick), (34 + 80 * quick) * (0.4 + 0.6 * n), 0.5, [2.5, 8]);
        const l = lumps.list[lumps.list.length - 1];
        if (l) l.vx += clamp((to.x - from.x) * 9, -260, 260) * k;
      }
    },
    click: (go, cx, cy) => {
      awake(3.4);
      const mine = ++act;
      const { x, y } = down(cx, cy);
      if (cy < shore) embers(cx, cy, 12, 200, 3.1, 8);
      if (toLetters(cx, cy) < 24) field.press(cx, cy, 52 * size, 9);
      if (go === 1) {
        // The crust breaks open and a thick splash comes up.
        time.over(0.34, (t) => breaks(x, y, 16 + 40 * t));
        spout(x, y, 96, 0.8);
        splash(x, y, 7, 128, [4, 14]);
        time.after(0.13, () => splash(x, y, 4, 70, [3, 9]));
      } else if (go === 2) {
        // Three spouts, one after the other, down the current.
        const wide = Math.min(118 * k, s.width * 0.2);
        spout(x, y, 168, 1.15);
        [0, 1, 2].forEach((i) => time.after(i * 0.24, () => {
          const at = down(x + (1 - i) * wide, y + (i - 1) * 12 * k);
          breaks(at.x, at.y, 52);
          splash(at.x, at.y, 6, 150 + 26 * i, [4, 15]);
          warm = Math.min(1, warm + 0.3);
        }));
        time.over(0.9, (t) => breaks(x + (1 - 2 * t) * wide, y + (2 * t - 1) * 12 * k, 30));
      } else {
        // A fountain. All of the river glows through its crust; then the crust closes again.
        const on = (run: (t: number) => void) => (t = 0) => {
          if (act === mine) run(t);
        };
        awake(7.4);
        breaks(x, y, 40);
        Object.assign(jet, { x: place[0], y: horizon + deep * place[1], high: 0, wide: (s.phone ? 30 : 56) * size });
        const most = place[2] * size;
        time.over(0.3, on(() => breaks(jet.x, jet.y, 60)));
        time.over(2.9, on((t) => {
          jet.high = t >= 1 ? 0 : most * Math.min(1, t * 5) ** 0.6 * (1 - clamp((t - 0.72) / 0.28, 0, 1) ** 1.5) * (0.9 + 0.1 * Math.sin(t * 31));
          spouts = most > 0 && t < 0.8 ? 1 : 0;
          warm = 1;
        }), 0.2);
        time.over(0.9, on((t) => (blaze = Math.max(blaze, t * t * (3 - 2 * t)))), 0.15);
        time.over(3.9, on((t) => (blaze = 1 - t * t * (3 - 2 * t))), 3);
        for (let i = 0; i < 7; i++) time.after(0.45 + i * 0.3, on(() => breaks(jet.x + between(rng, -150, 90) * k, jet.y + between(rng, -34, 70) * k, 34)));
      }
    },
    alone: () => {
      // Fresh lava comes out of the smoke and pushes through the gaps to the left; a bubble bursts in it.
      awake(4.6);
      const far = end + 160 * k;
      time.over(4.4, (t) => {
        surge.at = -110 * k + far * t;
        surge.much = Math.min(1, t * 6) * (1 - clamp((t - 0.72) / 0.28, 0, 1));
      });
      const x = river[1] + 40 * k;
      time.after(0.75, () => {
        const at = down(x, horizon + deep * 0.62);
        breaks(at.x, at.y, 34);
        splash(at.x, at.y, 4, 74, [3, 11]);
      });
      time.after(1.7, () => {
        const at = down(x - 90 * k, horizon + deep * 0.34);
        breaks(at.x, at.y, 30, 7);
        splash(at.x, at.y, 3, 60, [3, 9]);
      });
    },
    step: (dt) => {
      const still = stage.now() > until;
      pace += ((still ? 0 : 1) - pace) * (1 - Math.exp(-dt * (still ? 1.9 : 3)));
      if (still && pace < 0.015) pace = 0;
      flow += pace * dt * (0.2 + 0.24 * blaze);
      warm = warm < 0.02 ? 0 : warm * Math.exp(-dt * 0.9);
      if (spouts && rng() < dt * 30) lumps.throw(jet.x, jet.y - jet.high * 0.3, 1, (jet.high * 0.95) / size, 0.6, [2.5, 10.5]);
      if (spouts && rng() < dt * 26) embers(jet.x, jet.y - jet.high * between(rng, 0.2, 0.9), 4, 380, 1, 22);
      if (!place[2] && blaze > 0.55 && rng() < dt * 26) embers(between(rng, 10, end - 20 * k), shore + between(rng, 10, 90) * k, 3, 430, 0.5, 20);
      return lumps.step(dt) || pace > 0 || blaze > 0 || warm > 0 || jet.high > 0;
    },
    values: () => ({
      uK: k, uHor: hor, uGrid: grid, uRiver: river, uFlow: flow, uBlaze: blaze, uHeat: Math.min(1, warm + 0.8 * surge.much * pace), uSurge: [surge.at, surge.much],
      uJet: [jet.x, jet.y, jet.high, jet.wide], uLumps: lumps.values(), uFling: lumps.flings(), uMany: lumps.list.length, uBox: lumps.box(),
      uFade: [side ? 170 * k : 60 * k, s.phone ? 0 : 1, place[2] ? 0 : 1],
    }),
  };
}

export const LAVA_RIVER: SurfaceSpec = {
  id: "lava-river", picture: "uuh6uNEGqLCU7wQ2L4xMqYv0DPr",
  people: [[0.445, 1.02], [0.46, 0.87], [0.505, 0.82], [0.495, 0.56], [0.53, 0.3], [0.56, -0.02], [1.02, -0.02], [1.02, 1.02]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uHor: "vec4", uGrid: "vec2", uRiver: "vec4", uFlow: "float", uBlaze: "float", uHeat: "float", uSurge: "vec2", uJet: "vec4",
    uLumps: `vec4[${MOST_LUMPS}]`, uFling: `vec2[${MOST_LUMPS}]`, uMany: "float", uBox: "vec4", uFade: "vec3",
  },
  letters: "mine", heal: 10, rim: 0.12, alone: [0.4, 28, 38],
  area: (s) => {
    const { k, hor } = shapeOf(s);
    if (s.phone) return { left: 0, top: Math.max(0, s.ink.top - 60), width: s.width, height: s.height };
    return { left: 0, top: 0, width: Math.min(s.width, Math.max(hor[3], s.ink.left + s.ink.width + 40) + 20 * k), height: s.height };
  },
  play,
};
