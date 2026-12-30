/** The Witcher: hammered silver, black with tarnish, that trembles when something comes near and shines where it is wiped. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_CLAWS, MOST_DENTS } from "./material";

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 500, 0.62, 1.3);
  const eyes = [s.still.left + 0.47 * s.still.width, s.still.top + 0.385 * s.still.height] as const;
  const edge = s.still.top + 0.89 * s.still.height;
  // All the texts under the title as one block: middle and half size.
  const below = s.texts.filter((r) => r.top > s.ink.top + s.ink.height * 0.5);
  const at = below.length ? below : [s.ink];
  const [l, t0] = [Math.min(...at.map((r) => r.left)), Math.min(...at.map((r) => r.top))];
  const [r0, b0] = [Math.max(...at.map((r) => r.left + r.width)), Math.max(...at.map((r) => r.top + r.height))];
  const block = [(l + r0) / 2, (t0 + b0) / 2, (r0 - l) / 2, (b0 - t0) / 2];
  const dents = Array.from({ length: MOST_DENTS }, () => ({ x: 0, y: 0, r: 1, deep: 0 }));
  const claws = Array.from({ length: MOST_CLAWS }, () => ({ x: 0, y: 0, turn: 0, way: 0, open: 0 }));
  const ring = { x: 0, y: 0, r: 0, much: 0 };
  const bare = { x: 0, y: 0, far: 0, much: 0 };
  const torch = { x: 0, y: 0, much: 0 };
  let [shake, amber, blows, cuts] = [0, 0, 0, 0];
  const flakes = (x: number, y: number, n: number, wide: number) =>
    bits.throw({ kind: "crumb", n, x, y, wide, size: [0.7, 2.6], speed: 150 * k, angle: -Math.PI / 2, spread: 1.5, color: [0.1, 0.12, 0.15] });
  const wave = (x: number, y: number, seconds: number, much: number) =>
    time.over(seconds, (t) => Object.assign(ring, { x, y, r: t * Math.max(s.width, s.height) * 0.9 * seconds, much: much * (1 - t) }));

  return {
    stroke: ({ from, to, speed }) => field.stroke(from.x, from.y, to.x, to.y, (25 + 9 * Math.min(1, speed / 1800)) * k, 11),
    click: (go, x, y) => {
      if (go === 1) {
        // One blow of the hammer; the plate springs back later.
        const d = dents[blows++ % MOST_DENTS];
        Object.assign(d, { x, y, r: between(rng, 50, 58) * k });
        time.over(0.09, (t) => (d.deep = t));
        time.over(0.5, (t) => (d.deep = 1 - t * t), 4.2);
        wave(x, y, 0.7, 0.8);
        time.over(0.8, (t) => (shake = Math.max(shake * 0.9, 0.35 * (1 - t))));
        flakes(x, y, 14, 30 * k);
      } else if (go === 2) {
        // Something claws it.
        const c = claws[cuts++ % MOST_CLAWS];
        Object.assign(c, { x, y, turn: between(rng, 0.62, 0.95), way: 0, open: 1 });
        time.over(0.2, (t) => (c.way = 0.06 + 0.94 * t));
        time.over(1.6, (t) => (c.open = 1 - t), 4.4);
        time.over(0.6, (t) => (shake = Math.max(shake * 0.9, 0.55 * (1 - t))));
        for (let i = 0; i < 4; i++) time.after(0.04 + i * 0.05, () => flakes(x + (i - 1.5) * 52 * k, y + (i - 1.5) * 42 * k, 7, 34 * k));
      } else {
        // Struck like a gong: the tarnish jumps off, then grows back through all its colours.
        Object.assign(bare, { x, y, much: 1 });
        const wide = s.phone ? s.width : eyes[0];
        const far = Math.hypot(Math.max(x, wide - x), Math.max(y, s.height - y)) + 200 * k;
        time.over(0.7, (t) => (bare.far = far * t));
        wave(x, y, 1.1, 1);
        time.over(2.6, (t) => (shake = 0.5 * (1 - t) ** 2));
        time.over(2.4, (t) => (amber = Math.sin(Math.PI * t) ** 0.7), 0.25);
        time.over(3.2, (t) => (bare.far = far * (1 - t) ** 1.3), 1.9);
        for (let i = 0; i < 6; i++) time.after(0.05 + i * 0.09, () => flakes(x + between(rng, -0.3, 0.3) * s.width, y + between(rng, -0.25, 0.25) * s.height, 16, (60 + i * 40) * k));
      }
    },
    alone: (turn) => {
      // A light is carried past; the silver feels it and trembles.
      const from = s.phone ? [s.width * 1.05, edge + 20] : [Math.min(s.width * 0.52, eyes[0] - 0.2 * s.still.width), s.height * 0.12];
      const to = s.phone ? [-40, s.ink.top + s.ink.height] : [-60 * k, s.ink.top + s.ink.height * 0.7];
      const [a, b] = turn % 2 === 1 ? [from, to] : [to, from];
      time.over(2.8, (t) => {
        const q = t * t * (3 - 2 * t);
        Object.assign(torch, { x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q + 30 * k * Math.sin(t * 5), much: t >= 1 ? 0 : Math.min(1, t * 7, (1 - t) * 5) });
      });
    },
    values: () => ({
      uK: k, uBlock: block, uEdge: edge, uEyes: eyes, uShake: shake, uAmber: amber, uTorch: [torch.x, torch.y, torch.much],
      uMoon: s.phone ? [s.width * 0.5, s.ink.top, s.width * 0.8, 130] : [s.width * 0.34, s.height * 0.12, s.width * 0.34, s.height * 0.62],
      uRing: [ring.x, ring.y, ring.r, ring.much], uBare: [bare.x, bare.y, bare.far, bare.much],
      uDent: dents.flatMap((d) => [d.x, d.y, d.r, d.deep]),
      uClaw: claws.flatMap((c) => [c.x, c.y, c.turn, c.way]), uClawOpen: claws.map((c) => c.open),
    }),
  };
}

export const SILVER_ETCH: SurfaceSpec = {
  id: "silver-etch", picture: "kysKBF2CJG9qfQDSCDaboJrkZy1",
  people: [[0.28, 0], [0.252, 0.11], [0.234, 0.24], [0.226, 0.37], [0.219, 0.52], [0.212, 0.65], [0.219, 0.78], [0.229, 0.89], [0.22, 1], [0.85, 1], [0.78, 0.87], [0.7, 0.8], [0.7, 0.65], [0.745, 0.55], [0.75, 0.43], [0.735, 0.31], [0.72, 0.18], [0.69, 0.07], [0.64, 0]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uBlock: "vec4", uEdge: "float", uEyes: "vec2", uShake: "float", uAmber: "float", uTorch: "vec3", uMoon: "vec4", uRing: "vec4", uBare: "vec4",
    uDent: `vec4[${MOST_DENTS}]`, uClaw: `vec4[${MOST_CLAWS}]`, uClawOpen: `float[${MOST_CLAWS}]`,
  },
  letters: "mine", heal: 6.5, rim: 0, alone: [0.7, 9, 22], follow: true, play,
};
