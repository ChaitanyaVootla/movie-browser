/** Suits: a big blue silk tie lies round the title, tied beside it. Pull it, flick it; the third click opens it, and it ties itself again step by step. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";
import type { MeshPlay, MeshSpec, Tools } from "../kit/mesh/run-mesh";
import type { Seat } from "./path";
import { BIT_GLSL, ROOM, SKIN, UNIFORMS } from "./shaders";
import { Tie, tieMesh } from "./tie";

const ease = (t: number) => t * t * (3 - 2 * t);
/** The left man's sleeve begins here, in shares of the still. */
const SLEEVE = 0.4;

/** Where the knot sits, what the loop goes round, and the lane beside the title in which everything happens. */
export function seat(s: SurfaceScene): Seat {
  const { ink, still } = s;
  const right = ink.left + ink.width;
  const sleeve = still.left + SLEEVE * still.width;
  const words = Math.min(s.height, ...s.texts.map((t) => t.top)) - 6;
  if (s.phone || sleeve - right < 150) {
    // No room beside the title: it hangs above it on the wall, and its blade behind the letters, down to the words.
    const k = clamp(ink.top / 270, 0.4, 1);
    const y = Math.min(ink.top - 84 * k, 122 * k);
    const x = ink.left + ink.width * (s.phone ? 0.2 : 0.215);
    return { x, y, k, drop: Math.min(s.height - y - 16, words - y, 470 * k), round: { left: ink.left, top: ink.top - 10, width: ink.width, height: ink.height + 20 }, lane: [x - 18 * k, Math.max(x + 12 * k, sleeve - 74 * k)], words, short: true };
  }
  const k = clamp((s.height - 40) / 500, 0.62, 1.25) * clamp((sleeve - right) / 300, 0.55, 1);
  const y = Math.min(ink.top - 40 * k, s.height * 0.32);
  const text = Math.max(right, ...s.texts.map((t) => t.left + t.width)) + 6;
  const last = sleeve - 78 * k;
  const x = clamp(Math.max(right + 78 * k, (right + sleeve) / 2 - 8 * k, text + 88 * k), right + 70 * k, last - 24 * k);
  return {
    x, y, k, drop: s.height - y - 26, round: { left: ink.left - 10, top: ink.top - 52 * k, width: ink.width + 28, height: ink.height + 50 * k },
    lane: [Math.min(x - 15 * k, text + 70 * k), last], words,
  };
}

function play({ scene: s, time }: Tools): MeshPlay {
  const at = seat(s);
  const tie = new Tie(at);
  const { k } = at;
  let shape = tie.points();
  let fresh = true;
  let [calm, quiet] = [9, true];
  let busy = 0;

  const own = (seconds: number) => {
    busy++;
    time.after(seconds, () => busy--);
  };
  /** Drawn tight: the front closes, the loop comes nearer, a little silk runs through and back. */
  const tighten = (delay: number, much: number) => {
    time.over(0.24, (t) => ([tie.tight, tie.slide] = [much * ease(t), 5 * k * much * ease(t)]), delay);
    time.over(0.6, (t) => ([tie.tight, tie.slide] = [much * (1 - ease(t)), 5 * k * much * (1 - ease(t))]), delay + 0.3);
    time.after(delay + 0.12, () => tie.push(0, 1.7 * much));
  };
  const leap = (to: number, delay: number, long: number, how: (t: number) => number) => {
    time.after(delay, () => {
      tie.leap();
      tie.made = to;
    });
    time.over(long, (t) => (tie.blend = 1 - how(t)), delay + 0.001);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [clamp(to.x - from.x, -90, 90), clamp(to.y - from.y, -90, 90)];
      const near = tie.drag(to.x, to.y, dx, dy, (120 + Math.min(50, speed / 30)) * k);
      const knotNear = Math.exp(-(((to.x - at.x) ** 2 + (to.y - at.y - 20 * k) ** 2) / (120 * k) ** 2));
      const sway = Math.max(knotNear, near * 0.3);
      tie.sway[0] = clamp(tie.sway[0] + dx * 0.4 * sway, -44 * k, (at.short ? 16 : 40) * k);
      tie.sway[1] = clamp(tie.sway[1] + dy * 0.4 * sway, -30 * k, 46 * k);
      if (!busy) {
        // Up and to the side it comes loose, down it is pulled tight and the silk runs through the knot.
        tie.loose = clamp(tie.loose + (Math.abs(dx) * 0.006 - dy * 0.006) * sway, 0, 1);
        const pull = clamp(tie.slide / (17 * k) + (dy / (150 * k)) * sway, -0.6, 1);
        [tie.slide, tie.tight] = [pull * 17 * k, Math.max(0, pull) * 1.5];
      }
      // Anywhere else the air of it still moves the end.
      if (near < 0.05 && speed > 300) tie.push(clamp(dx * 0.05, -2.2, 2.2), 0.5);
      [calm, quiet] = [0, false];
    },
    click: (go, x) => {
      const way = x < at.x ? 1 : -1;
      if (go === 1) {
        // Flicked up: it swings towards us and shows its lining.
        tie.push(way * 1.6, 7, way * 30);
      } else if (go === 2) {
        if (busy) return tie.push(way * 2.4, 5, way * 14);
        own(1.8);
        time.over(0.34, (t) => (tie.loose = ease(t)));
        time.over(0.34, (t) => (tie.lift = 0.5 * ease(t)), 0.1);
        tie.push(-way * 1.8, 1.4);
        time.over(0.26, (t) => ([tie.loose, tie.lift] = [1 - ease(t), 0.5 * (1 - ease(t))]), 0.72);
        tighten(0.74, 1.6);
        time.after(0.86, () => tie.push(way * 1.2, 1.5, way * 8));
      } else {
        if (busy > 0 && tie.strict) return;
        own(6.4);
        tie.strict = true;
        // It comes open, the end is drawn out, and falls straight down.
        const open = tie.loose;
        time.over(0.3, (t) => (tie.loose = open + (1 - open) * ease(t)));
        time.over(0.34, (t) => ([tie.made, tie.loose] = [5 - 0.999 * t, 1]), 0.31);
        time.over(0.34, (t) => (tie.made = 4 - 0.999 * t * (0.5 + 0.5 * t)), 0.66);
        time.after(1.0, () => (tie.loose = 0));
        leap(0, 1.02, 0.42, ease);
        time.after(1.2, () => tie.push(0, 0.7));
        // And is tied again: over, behind, over, up, through, tight.
        let when = 1.85;
        const steps = [0.62, 0.5, 0.66, 0.66, 0.62, 0.42];
        steps.forEach((long, n) => {
          if (n === 3) {
            leap(3, when, 0.14, (t) => t);
            when += 0.05;
          }
          time.over(long, (t) => (tie.made = n + t), when);
          when += long + 0.03;
        });
        tighten(when - 0.24, 1.3);
        time.after(when + 0.3, () => (tie.strict = false));
      }
    },
    alone: () => {
      if (busy) return;
      own(2.2);
      // The front opens, the silk is lifted out over it and drawn tight again, a little better.
      time.over(0.55, (t) => (tie.loose = 0.85 * ease(t)));
      time.over(0.6, (t) => (tie.lift = ease(t)), 0.15);
      time.over(0.55, (t) => ([tie.lift, tie.loose] = [1 - ease(t), 0.85 * (1 - ease(t))]), 0.95);
      tighten(1.3, 1);
    },
    step: (dt) => {
      calm += dt;
      if (!busy && calm > 0.35 && !quiet) {
        const by = Math.exp(-dt * 6);
        for (const c of [0, 1]) tie.sway[c] *= by;
        [tie.loose, tie.slide, tie.tight] = [tie.loose * by, tie.slide * by, tie.tight * by];
        if (Math.hypot(...tie.sway) + tie.loose * 60 + Math.abs(tie.slide) < 0.25) {
          [tie.loose, tie.slide, tie.tight, quiet] = [0, 0, 0, true];
          tie.sway = [0, 0];
        }
      } else if (busy) {
        const by = Math.exp(-dt * 4);
        for (const c of [0, 1]) tie.sway[c] *= by;
      }
      tie.step(dt);
      shape = tie.points();
      fresh = true;
      return busy > 0 || !quiet || tie.moving || calm < 0.4;
    },
    points: () => {
      const now = fresh;
      fresh = false;
      return now ? shape : null;
    },
    values: () => ({
      uLand: s.phone ? [s.still.top + s.still.height * 0.72, s.still.top + s.still.height * 0.96] : [s.still.left + s.still.width * 0.2, s.still.left + s.still.width * 0.36],
      uTie: [at.x, at.y, at.k, tie.all / at.k], uFront: (at.short ? 230 : 88) * at.k, uPool: s.phone ? 0.6 : 1,
    }),
    bones: () => Array.from({ length: 6 }, () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).flat(),
    shade: () => {
      const [l, t] = [Math.min(at.round.left, at.x) - 90 * at.k, Math.min(at.round.top - 130 * at.k, at.y - 290 * at.k)];
      return { left: l, top: t, width: at.x + 190 * at.k - l, height: s.height + 40 - t };
    },
    middle: () => ({ x: at.x, y: at.y + 60 * at.k }),
  };
}

export const WINDSOR_KNOT: MeshSpec = {
  id: "windsor-knot", picture: "eONx2NqeLqexziFcZeyRXY0A3Is",
  people: [[0.4, 1], [0.418, 0.667], [0.498, 0.53], [0.505, 0.45], [0.475, 0.27], [0.483, 0.13], [0.55, 0.045], [0.625, 0.16], [0.625, 0.29], [0.61, 0.44], [0.7, 0.57], [0.8, 0.43], [0.775, 0.29], [0.772, 0.13], [0.85, 0.06], [0.922, 0.16], [0.9, 0.44], [1, 0.5], [1, 1]],
  room: ROOM, skin: SKIN, bit: BIT_GLSL, uniforms: UNIFORMS, sun: [-0.42, -0.5, 0.757], alone: [0.4, 21, 32],
  mesh: tieMesh, play,
};
