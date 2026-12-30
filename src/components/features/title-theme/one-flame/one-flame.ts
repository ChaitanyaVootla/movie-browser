/** One candle: the hand is a draught or a shelter; a breath, a flame that goes out and comes back, and others in the dark. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { createHover, Flame, type Hover } from "./breath";
import { ROOM } from "./material";

/** The hand while it only hovers: the surface tells the play of strokes alone. Written by one-flame-layer.tsx. */
export const HOVER: Hover = createHover();

/** Where the candle stands. Exported for the test. */
export function candleOf(s: SurfaceScene) {
  const size = s.phone ? 0.62 : clamp(s.height / 540, 0.85, 1.35);
  const right = Math.max(s.ink.left + s.ink.width, ...s.texts.map((t) => t.left + t.width));
  const face = Math.min(...s.people.map((p) => p.x));
  // An upright tablet: the title stands on the picture, so the candle goes to the window on its other side.
  const over = !s.phone && face < right + 40;
  const x = s.phone ? Math.max(24, s.ink.left * 0.5) : over ? s.width * 0.9 : clamp(Math.min((right + face) / 2 - 12 * size, right + 110 * size), right + 44 * size, face - 40 * size);
  const y = s.phone ? s.ink.top - 4 : s.ink.top + s.ink.height * 0.62;
  const foot = s.phone ? Math.min(s.height, ...s.texts.map((t) => t.top)) - 4 : s.height;
  return { size, over, x, y, foot };
}

function play({ scene: s, time, now }: Stage): Play {
  const { size, over, x, y, foot } = candleOf(s);
  const flame = new Flame(x, y - 50 * size, size);
  const lamps = { on: 0, off: 0, there: 0 };
  let smoke = 0;
  let wentOut = -1e3;
  // Only the last click goes on: three quick ones never get into each other's way.
  let last = 0;
  const calm = (k: number) => k * k * (3 - 2 * k);
  const mine = () => {
    const me = ++last;
    return (run: (k: number) => void) => (k: number) => {
      if (me === last) run(k);
    };
  };
  const dark = () => {
    const from = lamps.off;
    if (lamps.there > 0) time.over(1.2, (k) => Object.assign(lamps, { off: from + (1.2 - from) * k, there: lamps.there > 0 && k < 1 ? Math.min(lamps.there, 1 - calm(k)) : 0 }));
  };

  return {
    stroke: ({ to, from, speed }) => flame.pass(to.x, to.y, to.x - from.x || 1, speed),
    click: (go, cx) => {
      const only = mine();
      const away = cx < x ? 1 : -1;
      if (go === 1) {
        dark();
        flame.light();
        flame.blow(1.1 * away, 0.4);
        time.after(0.75, () => only(() => flame.blow(0.6 * away, 0.25))(1));
      } else if (go === 2) {
        dark();
        flame.blow(1.25 * away, 0.2);
        time.over(0.16, only((k) => k === 1 && flame.out()));
        time.over(3.6, only((k) => ((smoke = calm(Math.min(1, k * 6)) * (1 - calm(Math.max(0, k * 2.2 - 1.2)))), k === 0 || wentOut < now() - 3.7 ? (wentOut = now()) : 0)), 0.16);
        // The last spark on the wick takes hold again.
        time.over(0.9, only((k) => (flame.ember = Math.max(flame.ember, k))), 2.1);
        time.over(0, only(() => flame.light()), 3);
      } else {
        smoke = 0;
        flame.light();
        flame.stir = Math.min(flame.stir, 0.25);
        Object.assign(lamps, { on: 0, off: 0 });
        const there = lamps.there;
        time.over(0.5, only((k) => (lamps.there = there + (1 - there) * k)));
        time.over(2.1, only((k) => (lamps.on = 1.3 * k)));
        time.over(3, only((k) => (lamps.off = 1.2 * k)), 4.6);
        time.over(1.6, only((k) => (lamps.there = 1 - calm(k))), 6);
      }
    },
    alone: (turn) => flame.blow(turn % 2 ? 0.62 : -0.5, 0.28),
    step: (dt) => flame.step(dt, now(), HOVER),
    values: () => ({
      uK: size, uFlame: [x, y, 122 * size * Math.max(0.05, flame.tall.x) * (0.4 + 0.6 * flame.lit), 16 * size * (0.75 + 0.25 * flame.tall.x) * (1 + 0.18 * Math.min(1, Math.abs(flame.lean.x)))],
      uLean: [flame.lean.x, 0.12 + flame.stir, flame.lit], uGlow: flame.glow(), uBody: [27, 11, foot - (s.phone ? 46 : 190) * size, foot], uEmber: flame.ember,
      uWall: [x - 70 * size, x + 55 * size, over ? 0 : 1], uSmoke: [smoke, now() - wentOut], uLamps: [lamps.on, lamps.off, lamps.there],
      uFloor: s.phone ? [s.ink.top - 74, 560, 40, 118] : [over ? s.ink.top + s.ink.height * 0.8 : s.ink.top - 26 * size, 1.52 * s.height, 66 * size, 190 * size],
    }),
  };
}

export const ONE_FLAME: SurfaceSpec = {
  id: "one-flame",
  picture: "gXvNfaetPlZt3PUPsBFcfZuoUFe",
  people: [[0.345, 0], [0.315, 0.14], [0.33, 0.33], [0.345, 0.42], [0.4, 0.5], [0.365, 0.64], [0.375, 0.78], [0.4, 0.88], [0.41, 1], [1, 1], [0.94, 0.9], [0.77, 0.73], [0.665, 0.62], [0.655, 0.52], [0.7, 0.49], [0.718, 0.3], [0.7, 0.1], [0.66, 0]],
  material: ROOM,
  uniforms: { uK: "float", uFlame: "vec4", uLean: "vec3", uGlow: "float", uBody: "vec4", uEmber: "float", uWall: "vec3", uSmoke: "vec2", uLamps: "vec3", uFloor: "vec4" },
  letters: "mine",
  heal: 1,
  rim: 0,
  alone: [1, 6, 12],
  follow: true,
  play,
};
