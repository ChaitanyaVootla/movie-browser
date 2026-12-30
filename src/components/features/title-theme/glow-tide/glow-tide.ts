/** The Way of Water: a night sea that shines where it breaks and where it is touched, over a garden that glows. */
import type { Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { PLANTS } from "./garden";
import { MATERIAL, RINGS } from "./material";
import { Rings, Swell } from "./swell";

/** As in the shader: px from us to the picture. */
const FAR = 620;
/** Further out nothing is seen. */
const HORIZON = 15;

export interface Shore {
  /** Horizon; the middle we look at; from this x on the waves stand high; the dark side is ours. */
  line: number;
  middle: number;
  tall: number;
  wide: boolean;
  end: number;
}

export function shoreOf(s: SurfaceScene): Shore {
  const face = Math.min(...s.people.map((p: Point) => p.x));
  if (s.phone) return { line: s.still.top + s.still.height * 0.44, middle: s.width * 0.5, tall: -300, wide: false, end: s.width };
  return { line: Math.min(s.still.top + s.still.height * 0.295, s.ink.top - 6), middle: s.width * 0.42, tall: s.ink.left + s.ink.width - 10, wide: true, end: Math.max(face + s.still.width * 0.34, s.ink.left + s.ink.width + 10) };
}

export interface Plant {
  x: number;
  y: number;
  size: number;
  /** How far it reaches to the left and to the right, in its own size. */
  reach: readonly [number, number];
}

/** Left edge of the people at a height; the right side when there is nobody. */
function peopleAt(s: SurfaceScene, y: number): number {
  let left = s.width;
  s.people.forEach((a, i) => {
    const b = s.people[(i + 1) % s.people.length];
    if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y) || a.y === b.y) return;
    left = Math.min(left, a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
  });
  return left;
}

/** The large plants near us: in the open water between the texts and the face, never behind either. The furthest first; null = no room for it. */
export function plantsOf(s: SurfaceScene): (Plant | null)[] {
  if (s.phone) return Array.from({ length: PLANTS }, () => null);
  const k = Math.min(1.25, Math.max(0.8, s.height / 545));
  const right = (r: { left: number; width: number }) => r.left + r.width;
  const after = Math.max(right(s.ink), ...s.texts.map(right));
  const low = Math.max(0, ...s.texts.filter((r) => r.top + r.height > s.height - 135 * k).map(right));
  const between = (share: number, y: number) => after + 60 * k + share * (peopleAt(s, y) - after - 60 * k);
  const at = (y: number) => s.height - y * k;
  const all: Plant[] = [
    { x: between(0.6, at(128)), y: at(128), size: 104 * k, reach: [0.62, 0.68] },
    { x: between(0.58, at(70)), y: at(70), size: 124 * k, reach: [0.64, 0.64] },
    { x: low + 88 * k, y: at(46), size: 106 * k, reach: [0.56, 0.56] },
    { x: after + 62 * k, y: at(38), size: 172 * k, reach: [0.34, 0.5] },
  ];
  const free = ({ x, y, size, reach: [l, r] }: Plant) =>
    x + size * r < Math.min(peopleAt(s, y), peopleAt(s, y - size * 0.5)) &&
    [s.ink, ...s.texts].every((t) => x + size * r < t.left || x - size * l > right(t) || y < t.top || y - size > t.top + t.height);
  return all.map((p) => (free(p) ? p : null));
}

/** Where on the water a point of the screen lies: right, away. Above the horizon = the far water under it. */
export function onWater(shore: Shore, x: number, y: number): readonly [number, number] {
  const down = Math.max(26, y - shore.line);
  return [(x - shore.middle) / down, FAR / down];
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng } = stage;
  const shore = shoreOf(s);
  const plants = plantsOf(s).flatMap((p) => (p ? [p.x, p.y, p.size, 1] : [0, 0, 1, 0]));
  const k = s.phone ? 0.6 : 1;
  const sea = new Swell();
  const rings = new Rings();
  /** The third click: how far out the light is, and from where on it has gone out again. */
  const bay = { much: 0, far: 0, x: 0, z: 3, back: HORIZON, turn: 0 };
  /** On the water the same hand is smaller further out. */
  const size = (y: number) => k * (0.4 + 0.9 * Math.min(1, Math.max(0, y - shore.line) / (s.height - shore.line)));
  const spray = (x: number, y: number, n: number, v: number, wide: number) =>
    bits.throw({ kind: "spark", n, x, y, wide, size: [1.2, 3.4 * k + 1], speed: v, angle: -Math.PI / 2, spread: 0.7, color: [0.25, 0.95, 0.9], life: 0.9 });
  const down = (y: number) => Math.max(y, shore.line + 34 * k);

  return {
    stroke: ({ from, to, speed }) => {
      const big = size(to.y);
      if (to.y < shore.line - 10 && from.y < shore.line - 10) return;
      field.stroke(from.x, from.y, to.x, to.y, (28 + 14 * Math.min(1, speed / 1500)) * big, 10);
      if (speed > 500 && rng() < 0.4) spray(to.x, to.y, 2, 90 + speed * 0.08, 16 * big);
    },
    click: (go, x, yy) => {
      const y = down(yy);
      const [wx, wz] = onWater(shore, x, y);
      time.over(0.35, (t) => field.press(x, y, (10 + 26 * t) * size(y), 8));
      spray(x, y, 14, 260 * (0.5 + size(y) * 0.6), 9);
      time.after(0.1, () => spray(x, y, 9, 170, 22 * k));
      if (go === 1) {
        rings.send(wx, wz, 1.25);
        time.after(0.45, () => rings.send(wx, wz, 0.7));
      } else if (go === 2) {
        rings.send(wx, wz, 0.9);
        sea.roll(1, true);
      } else {
        const mine = ++bay.turn;
        const only = (run: (t: number) => void) => (t: number) => void (mine === bay.turn && run(t));
        Object.assign(bay, { x: wx, z: wz, much: 1, far: 0.3, back: HORIZON });
        rings.send(wx, wz, 1.3);
        sea.roll(1, false);
        time.over(2.1, only((t) => (bay.far = 0.3 + HORIZON * t ** 1.7)));
        // Even steps on the screen are even steps of 1 / distance.
        time.over(2.5, only((t) => {
          bay.back = 1 / (1 / HORIZON + t * t * (3 - 2 * t) * 1.1);
          if (t === 1) bay.much = 0;
        }), 3.3);
      }
    },
    alone: () => {
      sea.roll(1, false);
    },
    step: (dt) => {
      const a = sea.step(dt);
      return rings.step(dt) || a;
    },
    values: () => ({
      uSea: [sea.at, sea.surge], uPlant: plants, uShore: [shore.line, shore.middle, shore.tall, shore.wide ? 1 : 0],
      uRing: rings.values(), uBay: [bay.much, bay.far, bay.x, bay.z], uBack: bay.back, uEnd: shore.end,
    }),
  };
}

export const GLOW_TIDE: SurfaceSpec = {
  id: "glow-tide",
  picture: "yEWkS8G6s6SzuHXkNso88luR2mF",
  letters: "mine",
  heal: 4.8,
  follow: true,
  rim: 0.2,
  alone: [0.3, 24, 36],
  // Hair, the long braid and the face; all that is right of them stays the still's.
  people: [
    [0.64, 0], [0.655, 0.12], [0.69, 0.26], [0.72, 0.31], [0.73, 0.42], [0.705, 0.53], [0.67, 0.62], [0.635, 0.68], [0.59, 0.715], [0.53, 0.75], [0.465, 0.8], [0.41, 0.86],
    [0.385, 0.93], [0.38, 1], [1, 1], [1, 0],
  ],
  material: MATERIAL,
  uniforms: { uSea: "vec2", uPlant: `vec4[${PLANTS}]`, uShore: "vec4", uRing: `vec4[${RINGS}]`, uBay: "vec4", uBack: "float", uEnd: "float" },
  area: (s) => ({ left: 0, top: 0, width: shoreOf(s).end, height: s.height }),
  play,
};
