/** Spider-Man 2: a sun no bigger than a lamp burns in the photo's alley. It lights the walls, pulls at the title, and hangs on the hand. */
import { clamp, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { LOOPS, Star } from "./star";

/** It burns this long after the last touch, s; then slower and slower. */
const AWAKE = 9;

function play(stage: Stage): Play {
  const { scene: s, bits, time, rng, toPeople } = stage;
  const r = s.phone ? 46 : clamp(s.width * 0.058, 62, 104);
  const wish = s.ink.left + s.ink.width * (s.phone ? 0.2 : 0.7);
  const y = Math.max(r * 0.95, s.ink.top - r * (s.phone ? 1.6 : 1.72));
  // Free of the man in the alley and of the suit: the best free place next to where we would like it.
  const free = (x: number) => Math.min(toPeople(x, y) - r - 16, 0);
  let x = wish;
  for (let to = r * 0.8; to < s.width * 0.62; to += 6) {
    const better = free(to) - free(x);
    if (better > 0 || (better === 0 && Math.abs(to - wish) < Math.abs(x - wish))) x = to;
  }
  let [left, right] = [x, x];
  while (left > r * 0.7 && free(left - 6) === 0) left -= 6;
  while (right < s.width - r && free(right + 6) === 0) right += 6;
  const home: Point = { x, y };
  // It may stand behind the letters (they go dark), never behind the smaller words.
  const star = new Star(home, r, { left, top: r * 0.8, right, bottom: Math.max(y, s.ink.top + s.ink.height + 24 - r * 0.9) }, rng, AWAKE);
  let held: Point | null = null;
  let letGo = 0;
  const ring = { r: 0, much: 0 };
  const hot = { all: 0, near: 0 };
  let pull = 0;
  let pulse = 0;

  const sparks = (x: number, y: number, n: number, speed: number, angle: number, spread: number) =>
    bits.throw({ kind: "spark", n, x, y, wide: r * 0.3, size: [1.2, 3.4], speed, angle, spread, color: [1, 0.62, 0.22], life: 0.9 });
  const wave = (much: number, seconds: number, far: number) =>
    time.over(seconds, (t) => {
      ring.r = r * 0.8 + far * (1 - (1 - t) ** 2);
      ring.much = much * (1 - t) ** 2;
    });

  return {
    stroke: ({ from, to, speed }) => {
      held = { x: to.x, y: to.y };
      letGo = 0.12;
      star.wake();
      hot.near = Math.min(0.75, hot.near + 0.05);
      if (speed > 500 && rng() < 0.5) sparks(star.x, star.y, 2, 220, Math.atan2(from.y - to.y, from.x - to.x), 1.4);
    },
    click: (go, x, y) => {
      const at = Math.atan2(y - star.y, x - star.x);
      star.wake();
      if (go === 1) {
        // An arch breaks out towards the hand.
        // Downwards it ends above the title.
        const most = Math.sin(at) > 0.25 ? (s.ink.top - star.y) / r / Math.sin(at) - 0.95 : 1.5;
        star.erupt(at, clamp(Math.min(most, Math.hypot(x - star.x, y - star.y) / r - 0.9), 0.5, 1.5), 2.6);
        sparks(star.x + Math.cos(at) * r, star.y + Math.sin(at) * r, 26, 520, at, 1.1);
        time.over(0.9, (t) => (pulse = 0.55 * (1 - t) ** 2 * Math.min(1, t * 9)));
        wave(0.35, 0.9, r * 3.5);
      } else if (go === 2) {
        // It draws breath: light and letters are pulled in, then it lets go.
        time.over(0.85, (t) => {
          pull = 1.2 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
          star.toSize = 1 - 0.2 * t;
          hot.near = Math.max(hot.near, 0.8 * t);
          if (t >= 1) star.toSize = 1;
        });
        time.after(0.95, () => {
          time.over(1.1, (t) => (pull = 1.2 * Math.cos(t * 13) * Math.exp(-t * 4.5) * (1 - t)));
          for (let i = 0; i < 4; i++) star.erupt(i * 1.57 + rng(), 0.6 + 0.3 * rng(), 2 + rng());
          sparks(star.x, star.y, 34, 460, 0, Math.PI);
          wave(0.5, 1.1, r * 6);
        });
      } else {
        // It swells, falls in on itself and is gone: only the hot letters are left in the dark. Then it lights again.
        star.toSize = 1.6;
        for (let i = 0; i < 4; i++) star.erupt(at + i * 1.6, 0.5 + 0.3 * rng(), 1.6);
        time.over(1, (t) => (hot.all = 0.9 * t * t));
        time.after(1, () => {
          star.toSize = 0.03;
          time.over(0.4, (t) => (star.toHeat = 1 + 0.4 * t));
        });
        time.after(1.45, () => (star.toHeat = 0));
        time.after(2.35, () => {
          star.toHeat = star.toSize = 1;
          sparks(star.x, star.y, 60, 700, 0, Math.PI);
          wave(0.9, 1.5, s.width * 0.6);
          star.erupt(rng() * 6, 0.9, 3);
          star.erupt(rng() * 6, 0.7, 3.4);
        });
        time.over(2.6, (t) => (hot.all = 0.9 * (1 - t) ** 1.5), 2.2);
        star.wake(8);
      }
    },
    alone: (turn) => {
      const at = turn === 1 ? 0.35 : rng() * 6.3;
      star.wake(turn === 1 ? AWAKE : 5);
      star.erupt(at, 0.45 + 0.25 * rng(), 3);
      time.after(0.25, () => sparks(star.x + Math.cos(at) * r, star.y + Math.sin(at) * r, 9, 300, at, 0.9));
    },
    step: (dt) => {
      if (held && (letGo -= dt) <= 0) held = null;
      hot.near *= Math.exp(-dt * 0.9);
      return star.step(dt, held) || hot.near > 0.004;
    },
    values: () => {
      const size = Math.max(0.02, star.size) * r;
      const beat = 1 + 0.035 * Math.sin(star.burn * 5.1) * Math.sin(star.burn * 2.3);
      return {
        uStar: [star.x, star.y, size, star.heat], uBurn: star.burn,
        uGlow: star.heat * beat * Math.min(1.5, 0.25 + 0.75 * star.size) * (1 + pulse), uPull: r * (0.07 + 0.34 * pull),
        uRing: [ring.r, ring.much], uHot: [hot.all, hot.near],
        uLoop: star.loops.flatMap((l) => [l.at, l.wide, l.high, l.much]),
        uEdge: s.phone ? [-20, -10] : [s.width * 0.36, s.width * 0.5], uText: [0, 90],
        // Where the alley's lines meet in the photo.
        uVanish: [s.still.left + s.still.width * 0.339, s.still.top + s.still.height * 0.565, s.phone ? 0.55 : s.still.width / 960],
        uFloor: [s.still.top + s.still.height * 0.52, s.still.top + s.still.height * 0.7],
      };
    },
  };
}

export const TINY_SUN: SurfaceSpec = {
  id: "tiny-sun", picture: "l7YISsScUdvsyHoLlM7x4PIqbiA",
  // The man, a thin bridge along the ground, the suit on the bin.
  people: [
    [0.3, 0.75], [0.3, 0.56], [0.275, 0.48], [0.278, 0.3], [0.31, 0.24], [0.31, 0.16], [0.35, 0.16], [0.352, 0.24], [0.385, 0.3], [0.385, 0.5], [0.363, 0.56], [0.37, 0.74],
    [0.57, 0.98], [0.585, 0.6], [0.61, 0.3], [0.67, 0.28], [0.76, 0.24], [0.84, 0.19], [1, 0.22], [1, 1], [0.36, 1],
  ],
  material: MATERIAL,
  uniforms: {
    uStar: "vec4", uBurn: "float", uGlow: "float", uPull: "float", uRing: "vec2", uHot: "vec2", uLoop: `vec4[${LOOPS}]`,
    uEdge: "vec2", uVanish: "vec3", uText: "vec2", uFloor: "vec2",
  },
  letters: "mine", heal: 0, rim: 0, alone: [0.8, 10, 24], play,
};
