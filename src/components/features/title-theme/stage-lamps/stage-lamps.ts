/** Bohemian Rhapsody: the still's own rig goes on as a wall of old stage lamps; light runs through it in waves, and it answers. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { BULBS } from "./bulbs";
import { MATERIAL, MOST_RINGS } from "./material";
import { wallFor } from "./wall";

function play({ scene: s, field, time, rng }: Stage): Play {
  const wall = wallFor(s.width, s.ink, s.phone);
  const k = s.phone ? 0.72 * (s.width / 390) : 1;
  const T = s.ink.width / 500;
  const rings = Array.from({ length: MOST_RINGS }, () => ({ x: 0, y: 0, r: 0, much: 0 }));
  const turn = { x: 0, y: 0, r: 0 };
  let [next, dark, full, beams, word] = [0, 0, 0, 0, 1];
  let show = 0;

  /** A wave of light runs out from there. */
  const wave = (x: number, y: number, much: number, speed = 820) => {
    const ring = rings[next++ % MOST_RINGS];
    const mine = next;
    const far = Math.hypot(Math.max(x, wall.end - x), Math.max(y, s.height - y)) + 420 * k;
    Object.assign(ring, { x, y, r: 0, much });
    time.over(far / (speed * k), (t) => {
      if (next >= mine + MOST_RINGS) return;
      ring.r = far * t;
      ring.much = t >= 1 ? 0 : much * (1 - 0.45 * t) * Math.min(1, (1 - t) * 5);
    });
  };
  /** The other coloured sheets come before the lamps, from there outwards; later the first ones again. */
  const change = (x: number, y: number) => {
    const far = Math.hypot(s.width, s.height);
    Object.assign(turn, { x, y, r: 0 });
    const mine = ++show;
    time.over(1.1, (t) => mine === show && (turn.r = far * t));
    time.over(1.4, (t) => mine === show && (turn.r = far * (1 - t)), 5.5);
  };

  const answer = (x: number, y: number) => {
    const mine = ++show;
    const only = (run: (t: number) => void) => (t: number) => void (mine === show && run(t));
    wave(x, y, 1.7, 1100);
    // It goes dark, one lamp after the other; only the sign still glows.
    time.over(0.55, only((t) => ([dark, word] = [t, 1 - 0.5 * t])), 0.22);
    // Two claps from the far ends.
    time.after(0.95, () => wave(0, s.height, 1.5, 1250));
    time.after(1.4, () => wave(wall.end + 90, 30, 1.7, 1250));
    // Then all of them, white hot, straight at us: the letters stand black before them.
    time.over(0.42, only((t) => ([full, beams] = [t, 0.6 * t])), 1.95);
    time.over(0.3, only((t) => (word = 0.5 * (1 - t))), 1.95);
    time.over(0.5, only((t) => (word = t)), 3);
    time.over(2.6, only((t) => ([full, beams] = [1 - t, 0.6 + 1.6 * Math.sin(Math.PI * t) - 0.6 * t])), 2.8);
    time.over(1.6, only((t) => (dark = 1 - t)), 4);
    time.over(0.4, only((t) => (turn.r *= 1 - t)), 1.95);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const fast = Math.min(1, speed / 1800);
      field.stroke(from.x, from.y, to.x, to.y, (24 + 16 * fast) * (s.phone ? 0.8 : 1), 9);
    },
    click: (go, x, y) => {
      if (go === 1) wave(x, y, 1.9);
      else if (go === 2) {
        wave(x, y, 1.7, 900);
        time.after(0.26, () => wave(x, y, 1.5, 900));
        change(x, y);
      } else answer(x, y);
    },
    alone: (n) => {
      // Light comes over from the still's rig, or up from the floor.
      if (n % 2) wave(wall.end + (s.phone ? 0 : 110), s.phone ? wall.end : 60, 1.5, 620);
      else wave(between(rng, 0.1, 0.8) * wall.end, s.height + 40, 1.1, 560);
    },
    values: () => {
      const low = s.ink.top + s.ink.height;
      return {
        uK: k, uGrid: [wall.x, wall.y, wall.near], uAxis: [wall.right.x, wall.right.y, wall.down.x, wall.down.y],
        uEnd: [wall.end, wall.lean, s.phone ? 40 : 46], uCalm: [low - 14 * T, low + 34 * T, s.ink.left + 0.72 * s.ink.width, s.ink.left + 1.5 * s.ink.width],
        uSwitch: [dark, full, beams], uWord: word, uTurn: [turn.x, turn.y, turn.r],
        uBulb: BULBS, uRing: rings.flatMap((r) => [r.x, r.y, r.r, r.much]),
      };
    },
  };
}

export const STAGE_LAMPS: SurfaceSpec = {
  id: "stage-lamps", picture: "xcaSYLBhmDzJ6P14bcKe0KTh3QV",
  // The guitarist with the neck of his guitar, the singer, the bassist.
  people: [
    [0.145, 0.6], [0.165, 0.42], [0.2, 0.2], [0.23, 0.17], [0.255, 0.18], [0.275, 0.0], [0.295, 0.0], [0.285, 0.17], [0.32, 0.36], [0.365, 0.6], [0.38, 0.48],
    [0.6, 0.27], [0.64, 0.14], [0.745, 0.18], [0.75, 0.33], [0.79, 0.45], [0.87, 0.48], [0.945, 0.6], [0.94, 1], [0.21, 1], [0.18, 0.68],
  ],
  material: MATERIAL,
  uniforms: {
    uK: "float", uGrid: "vec3", uAxis: "vec4", uEnd: "vec3", uCalm: "vec4", uSwitch: "vec3", uWord: "float", uTurn: "vec3", uBulb: `vec4[${BULBS.length / 4}]`, uRing: `vec4[${MOST_RINGS}]`,
  },
  letters: "mine", heal: 3.4, rim: 0, alone: [0.7, 9, 21],
  area: (s) => {
    const w = wallFor(s.width, s.ink, s.phone);
    if (s.phone) return { left: 0, top: Math.max(0, w.end - 40), width: s.width, height: s.height - Math.max(0, w.end - 40) };
    return { left: 0, top: 0, width: clamp(Math.max(w.end + 10, s.ink.left + s.ink.width + 70), 0, s.width), height: s.height };
  },
  play,
};
