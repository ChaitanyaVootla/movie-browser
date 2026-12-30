/** Blade Runner: the blind of her room, a searchlight and rain outside, smoke inside. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { wideness } from "../night-shutters/wide-land.glsl";
import { FINGER_MS, type HandAt } from "../one-way-glass/hand-at";
import { MATERIAL } from "./material";
import { PIECES, Slats } from "./slats";
import { downAt, lampAt, windowFor } from "./window";

/** Where the visitor's hand is; the layer keeps it up to date. */
export const HAND: HandAt = { x: 0, y: 0, here: false, at: 0 };

/** How the slats stand at rest: half open, their inner edge down. */
const REST = 0.7;
const ease = (k: number) => k * k * (3 - 2 * k);

function play({ scene: s, field, time, rng, now }: Stage): Play {
  const w = windowFor(s.width, s.height, s.ink, s.people, s.phone);
  const K = s.phone ? 0.62 : clamp(s.height / 540, 0.7, 1.15);
  const slats = new Slats(w.count, REST);
  const piece = (x: number) => (x / w.end) * (PIECES - 1);
  const row = (x: number, y: number) => downAt(w, Math.min(x, w.end), y) / w.pitch + w.above - 0.5;
  const wide = (px: number) => (px * K * (PIECES - 1)) / w.end;
  const home = { x: s.phone ? 0.15 : 0.17, y: s.phone ? (s.ink.top - 4) / s.height : 0.13 };
  const lamp = { x: home.x, y: home.y, much: 1 };
  const big = { x: -200, y: 0, much: 0 };
  let [open, drawn, show, grip] = [0, -9, 0, 0];

  /** The slats travel in the first rows of the hand's grid: nothing else needs it here. */
  const send = () => {
    for (let i = 0; i < w.count; i++)
      for (let j = 0; j < PIECES; j++) {
        const [o, to] = [i * PIECES + j, (i * field.cols + j) * 4];
        field.data[to] = slats.lift[o];
        field.data[to + 1] = slats.turn[o];
      }
    field.dirty = { from: 0, to: w.count - 1 };
  };
  send();

  /** From slat `v` up and down through all of them. */
  const wave = (v: number, pace: number, each: (i: number) => void) => {
    for (let i = 0; i < w.count; i++) time.after(Math.abs(i - v) * pace, () => each(i));
  };
  const rattle = (u: number, v: number, much: number) => wave(v, 0.022, (i) => slats.hit(u, i, wide(150), 0.55, Math.sign(i - v) * 5 * much, (i % 2 ? 9 : 12) * much * Math.exp(-Math.abs(i - v) / 16)));

  const flyBy = () => {
    const mine = ++show;
    const only = (run: (t: number) => void) => (t = 1) => void (mine === show && run(t));
    const y = s.phone ? s.ink.top + s.ink.height * 0.4 : s.height * 0.27;
    time.over(3.1, only((t) => Object.assign(big, { x: s.width * -0.2 + (w.end + s.width * 0.3) * t, y: y - 40 * Math.sin(t * 3), much: Math.sin(Math.PI * t) ** 1.3 })));
    time.over(0.9, only((t) => (lamp.much = 1 - 0.88 * ease(t))), 0.3);
    time.over(1.1, only((t) => (open = ease(t))), 0.3);
    // Its wind reaches the window with it: slat after slat turns level.
    for (let i = 0; i < w.count; i++) {
      time.after(0.35 + 0.025 * i, only(() => {
        slats.want[i] = 0.03;
        slats.hit(piece(w.end * 0.2), i, wide(260), 0.5, between(rng, -3, 3), -5);
      }));
      time.after(4.6 + 0.03 * i, only(() => (slats.want[i] = REST)));
    }
    time.over(1.8, only((t) => ([open, lamp.much] = [1 - ease(t), 0.12 + 0.88 * ease(t)])), 4.6);
  };

  return {
    stroke: ({ from, to, speed }) => {
      drawn = now();
      const fast = Math.min(1, speed / 1700);
      if (to.x > w.end + 40) return;
      slats.hit(piece(to.x), row(to.x, to.y), wide(46), 1.3, clamp((to.y - from.y) * 0.5, -5, 5), (1 + 5 * fast) * (to.x > from.x ? 1 : -1));
    },
    click: (go, x, y) => {
      const at = Math.min(x, w.end * 0.96);
      const [u, v] = [piece(at), clamp(row(at, y), 0, w.count - 1)];
      if (go === 1) rattle(u, v, 1.15);
      else if (go === 2) {
        // Somebody turns the rod: the room goes dark from there, and light again.
        const mine = ++show;
        wave(v, 0.03, (i) => mine === show && (slats.want[i] = -0.62));
        time.after(2.4, () => mine === show && wave(v, 0.03, (i) => mine === show && (slats.want[i] = REST)));
      } else flyBy();
    },
    alone: (n) => {
      if (show && open > 0) return;
      // The searchlight wanders along the window and back; a breath of wind goes with it.
      const [far, dip] = n % 2 ? [0.2, 0.07] : [-0.16, -0.05];
      const turn = show;
      time.over(6, (t) => {
        if (turn !== show) return;
        const k = Math.sin(Math.PI * ease(t));
        Object.assign(lamp, { x: home.x + far * k * (s.phone ? 1.6 : 1), y: home.y + dip * k * (s.phone ? 0.4 : 1), much: 1 + 0.25 * k });
      });
      for (let i = 0; i < w.count; i += 1) time.after(0.1 + 0.05 * (i % 7) + 0.02 * i, () => slats.hit(piece(w.end * 0.35), i, wide(200), 0.6, between(rng, -1.4, 1.4), 2.6));
    },
    step: (dt) => {
      const held = now() - drawn < 0.16;
      const here = HAND.here && HAND.x < w.end + 20 && performance.now() - HAND.at < (s.phone ? FINGER_MS : 1e9);
      grip += ((here ? (held ? 2.3 : 0.7) : 0) - grip) * (1 - Math.exp(-dt * (held ? 22 : 9)));
      const x = Math.min(HAND.x, w.end);
      const moves = slats.step(dt, grip > 0.02 ? { u: piece(x), v: row(x, HAND.y), wide: wide(held ? 95 : 70), open: grip } : null);
      send();
      return moves || Math.abs((here ? (held ? 2.3 : 0.7) : 0) - grip) > 0.02;
    },
    values: () => {
      const l = lampAt(w.far, lamp.x * s.width, lamp.y * s.height, w.lamp[2]);
      const low = s.ink.top + s.ink.height;
      return {
        uWall: [w.far.x, w.far.y, w.end, w.pitch], uSlat: [w.above, w.count, w.far.x * 1.13, w.far.x * 0.42], uLamp: [...l, lamp.much], uBig: [big.x, big.y, big.much], uKick: [open, 0, K],
        uCalm: s.phone ? [low - 6, low + 26, s.width * 2, s.width * 3] : [low - 26 * K, low + 60 * K, w.end * 0.75, w.end * 1.5],
        uFar: 520 * wideness(s.still),
        uEnd: s.phone ? [s.width * 3, s.width * 2, s.ink.top - 96, s.ink.top - 14] : [s.still.left + s.still.width * 0.62, w.end, 0, 1],
      };
    },
  };
}

export const BLIND_SLATS: SurfaceSpec = {
  id: "blind-slats", picture: "wfQTVBIQj1wJUe0jV3OZ4zOivIO",
  // Rachael: hair, face, the hand with the cigarette, arm and shoulders.
  people: [[0.37, 0], [0.39, 0.1], [0.385, 0.25], [0.4, 0.4], [0.42, 0.55], [0.36, 0.6], [0.3, 0.76], [0.2, 0.86], [0.12, 0.97], [0.12, 1], [1, 1], [0.98, 0.86], [0.8, 0.72], [0.72, 0.6], [0.76, 0.4], [0.78, 0.15], [0.74, 0]],
  material: MATERIAL,
  uniforms: { uWall: "vec4", uSlat: "vec4", uLamp: "vec4", uBig: "vec3", uKick: "vec3", uCalm: "vec4", uEnd: "vec4", uFar: "float" },
  letters: "mine", heal: 1, rim: 0, alone: [0.4, 21, 32], follow: true,
  area: (s) => (s.phone ? { left: 0, top: Math.max(0, s.ink.top - 100), width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, Math.max(s.ink.left + s.ink.width + 60, s.still.left + s.still.width * 0.62)), height: s.height }),
  play,
};
