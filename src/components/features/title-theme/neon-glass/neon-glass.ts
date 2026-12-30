/** Skyfall: dark glass at night. The light slides with the hand, a stroke draws light lines, the third click breaks the front pane. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_RINGS } from "./glass.glsl";

const GONE = -1e4;
const smooth = (t: number) => t * t * (3 - 2 * t);

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 480, 0.62, 1.35);
  const right = s.ink.left + s.ink.width;
  const below = s.texts.filter((r) => r.top > s.ink.top + s.ink.height * 0.5);
  const all = below.length ? below : [s.ink];
  const [l, t0] = [Math.min(...all.map((r) => r.left)), Math.min(...all.map((r) => r.top))];
  const [r0, b0] = [Math.max(...all.map((r) => r.left + r.width)), Math.max(...all.map((r) => r.top + r.height))];
  const block = [(l + r0) / 2, (t0 + b0) / 2, (r0 - l) / 2, (b0 - t0) / 2];
  const at = (u: number) => s.still.left + u * s.still.width;
  /** The title reaches over the man's back: no pane may stand before him. */
  const under = !s.phone && right > at(0.078);
  // Edges: x, how much light comes through, how far the light jumps there (its sign: which side the pane lies on), how near it is.
  const panes = s.phone
    ? [[0.3 * s.width, 0.5, -16, 10], [0.62 * s.width, 0.36, 22, 16], [0.9 * s.width, 0.7, 12, 22]]
    : [
        ...(under ? (at(0.028) > 30 ? [[at(0.028), 0.5, -13, 8]] : []) : [[Math.max(at(0.028), right + 9), 0.62, -13, 8], [Math.max(Math.min(right + 30 * k, at(0.01)), right - 14), 0.4, -21, 16], [s.ink.left + 0.3 * s.ink.width, 0.72, -17, 26]]),
        [at(0.785), 0.62, 19, 14], [at(0.91), 0.6, 15, 24],
      ];
  const pane = Array.from({ length: 5 }, (_, i) => panes[i] ?? [0, 0, 0, 0]).flat();
  /** The front pane, the one that carries the title, ends here. */
  const front = s.phone ? s.width + 40 : under ? right + 26 * k : (panes[1][0] ?? right);
  const pulse = { x: GONE, much: 0 };
  const rings = Array.from({ length: MOST_RINGS }, () => ({ x: 0, y: 0, r: 0, much: 0 }));
  const hue = { x: 0, y: 0, r: GONE, back: GONE };
  const broken = { x: 0, y: 0, t: 0 };
  let slide = 0;
  let swing = 0;
  let door = GONE;
  let ringNext = 0;
  bits.floor = () => Infinity;

  /** The light in the panes glides on by itself; it stays where it stops. */
  const glide = (by: number, seconds: number) => {
    let done = 0;
    time.over(seconds, (t) => {
      const now = smooth(t);
      slide += by * (now - done);
      done = now;
    });
  };
  /** One bright stretch runs along all the lines, from the picture through every pane. */
  const run = (seconds: number, much: number) => {
    const from = s.width * (s.phone ? 1.2 : 1.05);
    time.over(seconds, (t) => {
      pulse.x = from + (-160 * k - from) * t;
      pulse.much = much * Math.min(1, (1 - t) * 5);
    });
  };
  const ring = (x: number, y: number, far: number, seconds: number, delay = 0) => {
    const g = rings[ringNext++ % MOST_RINGS];
    time.over(seconds, (t) => Object.assign(g, { x, y, r: far * (1 - (1 - t) ** 2), much: t < 1 ? (1 - t) ** 0.8 : 0 }), delay);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const wide = (13 + 13 * Math.min(1, speed / 1700)) * k;
      field.stroke(from.x, from.y, to.x, to.y, wide, 10);
    },
    click: (go, x, y) => {
      if (go === 1) {
        ring(x, y, 330 * k, 1.15);
        ring(x, y, 230 * k, 1.1, 0.16);
        field.press(x, y, 30 * k, 10);
        glide(0.35, 1.2);
      } else if (go === 2) {
        const far = Math.hypot(Math.max(x, s.width - x), s.height * 1.15) + 160 * k;
        Object.assign(hue, { x, y, r: 0, back: GONE });
        time.over(0.9, (t) => (hue.r = far * smooth(t)));
        time.over(1.3, (t) => (hue.back = t < 1 ? -80 * k + (far + 80 * k) * smooth(t) : GONE), 2.7);
        time.after(4.02, () => (hue.r = GONE));
        glide(-1.5, 2.6);
        time.over(2.4, (t) => (swing = Math.sin(t * Math.PI * 2) * (1 - t) * 1.5));
      } else {
        Object.assign(broken, { x, y, t: 0.001 });
        door = GONE;
        time.over(1.7, (t) => (broken.t = 0.001 + 1.7 * t));
        ring(x, y, 520 * k, 0.7);
        for (let i = 0; i < 5; i++) time.after(0.1 + i * 0.06, () =>
          bits.throw({ kind: "crumb", n: 14, x: between(rng, 0.1, 0.9) * front, y: s.ink.top + between(rng, -0.6, 1.4) * s.ink.height, wide: 50 * k, size: [0.8, 3.6 * k], speed: 260 * k, angle: Math.PI / 2, spread: 1.4, color: rng() < 0.5 ? [0.85, 0.97, 0.98] : [0.2, 0.75, 0.78] }));
        // A new pane is drawn across from the left.
        time.over(1.25, (t) => (door = -10 + (front + 30) * smooth(t)), 2.7);
        time.after(4, () => ((broken.t = 0), (door = GONE)));
        time.after(3.7, () => run(1.1, 0.8));
      }
    },
    alone: (turn) => {
      run(2.1, 1);
      glide(turn % 2 ? -0.8 : 0.8, 2.3);
    },
    values: () => ({
      uK: k, uBlock: block, uPane: pane, uFloor: s.phone ? s.ink.top - 16 : 0, uUnder: under ? 1 : 0, uFrontX: front,
      uThrough: s.phone ? 0.5 * s.still.height - 16 - s.ink.height / 2 : s.still.top + 0.5 * s.still.height - (s.ink.top + s.ink.height / 2), uSlide: slide, uSwing: swing, uPulse: [pulse.x, pulse.much],
      uRing: rings.flatMap((g) => [g.x, g.y, g.r, g.much]), uHue: [hue.x, hue.y, hue.r, hue.back], uBreak: [broken.x, broken.y, broken.t], uDoor: door,
    }),
  };
}

export const NEON_GLASS: SurfaceSpec = {
  id: "neon-glass", picture: "wxZZYc7kHObKymA6mx0PBqh8rRl",
  people: [
    [0.045, 1], [0.078, 0.7], [0.095, 0.47], [0.115, 0.3], [0.155, 0.185], [0.208, 0.175], [0.212, 0.05], [0.25, 0.02], [0.33, 0.03], [0.35, 0.1],
    [0.345, 0.17], [0.46, 0.17], [0.47, 0.225], [0.68, 0.225], [0.68, 0.3], [0.52, 0.32], [0.515, 0.53], [0.42, 0.6], [0.405, 0.93], [0.35, 1],
  ],
  material: MATERIAL,
  uniforms: {
    uK: "float", uBlock: "vec4", uPane: "vec4[5]", uFloor: "float", uUnder: "float", uFrontX: "float", uThrough: "float", uSlide: "float", uSwing: "float",
    uPulse: "vec2", uRing: `vec4[${MOST_RINGS}]`, uHue: "vec4", uBreak: "vec3", uDoor: "float",
  },
  letters: "mine", heal: 6, rim: 0, alone: [0.4, 20, 34], follow: true, play,
};
