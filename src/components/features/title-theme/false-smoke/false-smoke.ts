/** Spider-Man: Far From Home: smoke in which nothing is real. It rolls out of the photo's green glow, and what it touches dissolves. */
import { clamp, type Point } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { Smoke } from "./smoke";

/** It rolls this long after the last touch, s; then slower and slower. */
const AWAKE = 9;
const ease = (t: number) => t * t * (3 - 2 * t);

function play(stage: Stage): Play {
  const { scene: s, field, time, rng, toPeople } = stage;
  const k = s.phone ? 0.62 : clamp(s.width / 1440, 0.8, 1.25);
  const hand: Point = { x: s.still.left + s.still.width * 0.385, y: s.still.top + s.still.height * 0.87 };
  // Where the photo's own left end is hidden by the page, smoke lies thick; towards the two it thins out and stays low.
  const dark = s.phone ? 0 : Math.max(s.width * 0.3, s.still.left + s.still.width * 0.12);
  // On tablets the two fill the hero: then the smoke stands low all round them.
  const crowded = !s.phone && hand.x < s.width * 0.25;
  const lies = (x: number, y: number) => {
    if (crowded) return clamp((y / s.height - 0.3) * 1.7, 0, 0.8);
    const [fx, fy] = [clamp((hand.x - x) / Math.max(120, hand.x - dark), 0, 1), y / s.height];
    const low = clamp((fy - 0.52) * 2.4, 0, 1);
    const near = Math.exp(-(((x - hand.x) / (150 * k)) ** 2 + ((y - hand.y) / (120 * k)) ** 2));
    // The city hangs in a gap at the upper left.
    const gap = 0.6 * Math.exp(-(((x - s.width * 0.25) / (s.width * 0.17)) ** 4 + ((y - s.height * 0.04) / (s.height * 0.32)) ** 4));
    const right = x > hand.x ? 0.42 * low * low : 0;
    const under = s.phone ? 0.75 * clamp((y - s.still.top - s.still.height * 0.62) / (s.still.height * 0.3), 0, 1) : 0;
    return clamp(Math.max(0.74 * ease(fx) * (0.72 + 0.3 * low) + 0.62 * low * (x < hand.x ? 1 : 0) - gap, right, 0.85 * near, under), 0, 1);
  };
  const smoke = new Smoke(s.width, s.height, lies, (x, y) => toPeople(x, y) < 0);
  const go = { all: 0, fill: 0, other: 0, gone: 0, hue: 0, glow: 1, swirl: 0 };
  let awake = AWAKE;
  let pace = 1;
  let drift = 0;
  let jet = 0;
  let aim: Point = { x: hand.x - 300 * k, y: hand.y - 200 * k };
  let playing = false;

  const flow = (dt: number) => {
    // The hand always gives a little smoke; `jet` lets it shoot out.
    const [ax, ay] = [aim.x - hand.x, aim.y - hand.y];
    const long = Math.max(1, Math.hypot(ax, ay));
    const speed = 36 + 900 * jet;
    smoke.round(hand.x, hand.y, (70 + 40 * jet) * k, (o, w) => {
      smoke.u[o] += ((ax / long) * speed - smoke.u[o]) * w * Math.min(1, dt * 9);
      smoke.v[o] += ((ay / long) * speed - smoke.v[o]) * w * Math.min(1, dt * 9);
      smoke.thick[o] = Math.min(1.3, smoke.thick[o] + w * dt * (0.8 + 7 * jet));
    });
    if (go.swirl > 0.01) {
      const [cx, cy] = [s.width * 0.45, s.height * 0.5];
      smoke.each((o, x, y) => {
        smoke.u[o] += (-(y - cy) * 2.6 + (cx - x) * 0.5) * go.swirl * dt;
        smoke.v[o] += (x - cx) * 1.5 * go.swirl * dt;
      });
    }
    smoke.step(dt, 34 * k, 2.6, 2.1);
  };
  const show = () => {
    const { cols, rows, thick, dx, dy, veil } = smoke;
    for (let j = 0, o = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++, o++) {
        const at = (j * field.cols + i) * 4;
        field.data[at] = thick[o];
        field.data[at + 1] = dx[o];
        field.data[at + 2] = dy[o];
        field.data[at + 3] = veil[o];
      }
    }
    field.dirty = { from: 0, to: rows - 1 };
  };
  // It has been rolling for a while when we first see it.
  for (let i = 0; i < 70; i++) flow(1 / 30);
  show();

  const burst = (x: number, y: number, r: number, speed: number, turn: number) =>
    smoke.round(x, y, r, (o, w, ax, ay) => {
      const long = Math.max(8, Math.hypot(ax, ay));
      smoke.u[o] += ((ax / long) * speed - (ay / long) * turn) * w;
      smoke.v[o] += ((ay / long) * speed + (ax / long) * turn) * w;
      smoke.veil[o] = Math.max(smoke.veil[o], Math.min(1, w * 2.2));
      smoke.thick[o] *= 1 - 0.75 * w;
    });

  return {
    stroke: ({ from, to, speed }) => {
      awake = Math.max(awake, AWAKE);
      const long = Math.hypot(to.x - from.x, to.y - from.y);
      const [ux, uy] = long > 0.5 ? [(to.x - from.x) / long, (to.y - from.y) / long] : [0, 0];
      const much = Math.min(760, 120 + speed * 0.7);
      const n = Math.max(1, Math.ceil(long / 26));
      for (let i = 1; i <= n; i++) {
        smoke.round(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n, 84 * k, (o, w) => {
          smoke.u[o] += (ux * much - smoke.u[o]) * w * 0.6;
          smoke.v[o] += (uy * much - smoke.v[o]) * w * 0.6;
          smoke.thick[o] *= 1 - 0.6 * w;
          smoke.veil[o] = Math.max(smoke.veil[o], w);
        });
      }
    },
    click: (nth, x, y) => {
      awake = Math.max(awake, AWAKE);
      if (nth === 1) {
        // It bursts open under the finger and turns: the picture there comes apart, then finds itself again.
        burst(x, y, 210 * k, 520, 430);
        time.after(0.22, () => burst(x, y, 260 * k, 120, 420));
      } else if (nth === 2) {
        // The glow shoots smoke right to the finger, and it changes its colour on the way.
        aim = { x, y };
        time.over(1.1, (t) => (jet = Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6 * (t < 0.95 ? 1 : 0)));
        time.over(0.7, (t) => (go.hue = Math.max(go.hue, ease(t))), 0.1);
        time.over(1.6, (t) => (go.hue = 1 - ease(t)), 3.4);
        time.over(1.8, (t) => (go.glow = 1 + 0.9 * Math.sin(Math.PI * t) * (1 - t)));
      } else {
        // Everything goes up in smoke; when it clears, the two stand before a London that hangs from the sky. Then that goes too.
        if (playing) return;
        playing = true;
        awake = 12;
        go.swirl = 1;
        burst(x, y, 300 * k, 700, 500);
        time.over(0.75, (t) => {
          go.all = ease(t);
          go.fill = 0.85 * ease(t);
        });
        time.over(0.95, (t) => (go.gone = Math.sin(Math.PI * t)), 0.15);
        time.after(0.8, () => ((go.other = 1), (go.all = 0)));
        time.over(1, (t) => (go.fill = 0.85 - 1.15 * ease(t)), 0.95);
        time.over(0.8, (t) => (go.swirl = 1 - t), 0.9);
        time.over(0.7, (t) => (go.fill = -0.3 + 1.15 * ease(t)), 3.9);
        time.after(3.9, () => (go.swirl = -0.8));
        time.after(4.62, () => ((go.other = 0), (go.all = 1)));
        time.over(1.3, (t) => {
          go.fill = 0.85 * (1 - ease(t));
          go.all = 1 - ease(t);
          go.swirl = -0.8 * (1 - t);
          if (t >= 1) playing = false;
        }, 4.65);
      }
    },
    alone: (turn) => {
      awake = Math.max(awake, turn === 1 ? AWAKE : 6);
      aim = { x: hand.x - between(rng, 260, 460) * k, y: hand.y - between(rng, 160, 330) * k };
      time.over(1.3, (t) => (jet = Math.max(jet * 0.5, 0.5 * Math.sin(Math.PI * t))));
      time.over(1.6, (t) => (go.glow = 1 + 0.5 * Math.sin(Math.PI * t) * (1 - t * 0.5)));
    },
    step: (dt) => {
      awake -= dt;
      pace += ((awake > 0 ? 1 : 0) - pace) * Math.min(1, dt * (awake > 0 ? 6 : 0.9));
      if (awake <= 0 && pace < 0.02) {
        pace = 0;
        return false;
      }
      const t = Math.min(dt, 1 / 30) * pace;
      drift += t;
      flow(t);
      show();
      return true;
    },
    values: () => ({
      uCell: smoke.cell, uK: k, uDrift: drift, uHandAt: [hand.x, hand.y, (crowded ? 420 : 210) * k], uGlow: go.glow, uHue: go.hue,
      uAll: go.all, uFill: go.fill, uFalse: go.other, uGone: go.gone, uDusk: 1, uSoft: 1.6, uBump: 1.6, uShade: s.phone ? 60 : 110,
      uEdge: s.phone ? [-20, -10] : [s.width * 0.42, Math.max(s.width * 0.5, s.still.left + s.still.width * 0.36)],
      uJoin: s.phone ? [-20, -10] : [0, 130],
      uCity: s.phone ? [0, -10, 1.5] : [s.width * 0.265 - s.still.width * 0.51, s.height * 0.13 - s.still.height * 0.62, 1.7],
    }),
  };
}

export const FALSE_SMOKE: SurfaceSpec = {
  id: "false-smoke", picture: "vamhMTvh9m9zFHDoR0v1nRtf6T4",
  people: [
    [0.39, 1], [0.4, 0.93], [0.425, 0.77], [0.455, 0.63], [0.445, 0.54], [0.458, 0.44], [0.445, 0.37], [0.415, 0.29], [0.403, 0.22], [0.418, 0.13], [0.455, 0.08], [0.495, 0.065],
    [0.54, 0.09], [0.574, 0.155], [0.582, 0.26], [0.61, 0.34], [0.65, 0.315], [0.7, 0.285], [0.7, 0.12], [0.72, 0.065], [0.755, 0.045], [0.795, 0.07], [0.807, 0.15], [0.795, 0.26],
    [0.77, 0.34], [0.81, 0.385], [0.822, 0.46], [0.81, 0.6], [0.835, 0.68], [0.86, 0.87], [0.893, 0.93], [0.89, 0.98], [0.86, 0.99], [0.8, 0.8], [0.795, 1],
  ],
  material: MATERIAL,
  uniforms: {
    uCell: "float", uK: "float", uDrift: "float", uHandAt: "vec3", uGlow: "float", uHue: "float", uAll: "float", uFill: "float", uFalse: "float", uGone: "float",
    uDusk: "float", uSoft: "float", uBump: "float", uShade: "float", uEdge: "vec2", uJoin: "vec2", uCity: "vec3",
  },
  letters: "mine", heal: 0, rim: 0, alone: [0.7, 10, 24], play,
};
