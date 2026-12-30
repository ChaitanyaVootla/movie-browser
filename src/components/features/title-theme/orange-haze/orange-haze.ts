/** Blade Runner 2049: the picture's orange haze over the whole hero, giants in it, and a hand that clears a view. How it looks: haze.glsl.ts. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { HAZE_MATERIAL, SLABS } from "./haze.glsl";

/** The plain's horizon in the still, share of its height. */
const HORIZON = 0.625;

/** The giants, far ones first: place (share of the way to the man), half width, height, half the slit (below 0: a round hole that wide), sway, lean, shoulder, foot (px at a 540 px still). */
const GIANTS: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
  [0.915, 13, 92, 1.4, 3, 0.05, 0.8, 0],
  [0.83, 24, 150, 1.8, 6, 0.12, 0.64, 1],
  [0.535, 24, 205, 2, 11, 0.1, 0.8, 3],
  [0.17, 40, 222, 2.6, 17, 0.14, 0.7, 5],
  [0.66, 60, 318, 4.2, 34, 0.15, 0.7, 9],
  [0.32, 82, 306, -31, 44, 0.17, 0.62, 12],
  [-0.06, 88, 352, 5, 58, 0.18, 0.8, 16],
];
/** The one with the round hole. */
const EYE = 5;

export function plainOf(s: SurfaceScene) {
  const k = clamp(s.still.height / 540, 0.42, 1.6);
  const man = s.still.left + 0.478 * s.still.width;
  const tight = !s.phone && man < s.ink.left + s.ink.width;
  const crest = s.ink.top + s.ink.height + (s.phone ? 5 : 4) * k;
  const slope = s.ink.left + s.ink.width + 18 * k;
  const away = Math.max(0, man - slope) / k;
  const meets = !s.phone && !tight && crest + k * (0.0007 * away * away + 0.22 * away) < s.still.top + 0.72 * s.still.height;
  return { slope, end: meets ? man - 2 * k : 1e5, k, y: s.still.top + HORIZON * s.still.height, reach: tight ? s.width * 0.8 : s.still.left + 0.44 * s.still.width, tight, crest };
}

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const { k, y, reach, crest, tight, slope, end } = plainOf(s);
  const swell = (v: number) => Math.sin(Math.PI * v);
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const giants = GIANTS.map(([x, w, h, slit]) => [x * reach, w * k, h * k, slit * k]).flat();
  const stands = GIANTS.map(([, , , , sway, lean, shoulder, foot]) => [sway, lean, shoulder, foot]).flat();
  // Dust is pushed gently, or the dune under it would show a bowl.
  const AIR = 4.6;
  let [air, wind, pushed, lamps] = [0, 0, 0, 0];
  const clear = { x: 0, y: 0, r: 0, back: -400 * k, go: 0 };
  const beam = { x: 0, y: 0, turn: 0, much: 0 };

  /** Wind; the dust moves only while it blows. */
  let blows = 0;
  const blow = (much: number, long: number) => {
    const me = ++blows;
    const from = wind;
    time.over(long, (v) => {
      if (me === blows) wind = v < 1 ? Math.max(from * (1 - v) ** 2, much * swell(v ** 0.6)) : 0;
    });
  };
  const sand = (x: number, y0: number, n: number, speed: number, angle: number) =>
    bits.throw({ kind: "crumb", n, x, y: y0, wide: 9 * k, size: [0.6, 1.5], speed, angle, spread: 0.6, color: [0.86, 0.42, 0.12], life: 1.2 });
  const hole = (x: number, y0: number, from: number, to: number, long: number) => time.over(long, (v) => field.press(x, y0, (from + (to - from) * (1 - (1 - v) ** 3)) * k, AIR));

  /** A swing of the hand through the dust: never one even track, but gusts of different width that leave it here and there. */
  const tear = (from: { x: number; y: number }, to: { x: number; y: number }, r: number) => {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const long = Math.hypot(dx, dy);
    const n = Math.max(1, Math.round(long / (54 * k)));
    const wild = Math.min(1, long / (70 * k));
    const [nx, ny] = long > 0 ? [-dy / long, dx / long] : [0, 0];
    let last = from;
    for (let i = 1; i <= n; i++) {
      const off = i < n ? (rng() - 0.5) * r * 0.9 * wild : 0;
      const next = { x: from.x + (dx * i) / n + nx * off, y: from.y + (dy * i) / n + ny * off };
      field.stroke(last.x, last.y, next.x, next.y, r * (1 - wild * (0.05 + 0.45 * rng())), AIR * (1 - 0.25 * wild * rng()));
      if (wild > 0.6 && rng() < 0.6) {
        const side = (rng() < 0.5 ? -1 : 1) * r * (0.75 + 0.6 * rng());
        field.press(next.x + nx * side, next.y + ny * side, r * (0.3 + 0.35 * rng()), AIR * (0.55 + 0.3 * rng()));
      }
      last = next;
    }
  };

  return {
    stroke: ({ from, to, speed }) => {
      const low = to.y > crest;
      if (low) field.stroke(from.x, from.y, to.x, to.y, 11 * k, 6);
      else tear(from, to, (46 + 26 * Math.min(1, speed / 2200)) * k);
      pushed = 1;
      if (low && rng() < 0.5) sand(to.x, to.y, 3, 60 + 120 * Math.min(1, speed / 1500), Math.atan2(to.y - from.y, to.x - from.x) - 0.6);
    },
    click: (go, x, y0) => {
      if (go === 1) {
        // A breath: a round view opens in the dust.
        hole(x, y0, 30, 128, 0.8);
        blow(1.2, 3.2);
        sand(x, Math.max(y0, crest), 14, 190 * k, -Math.PI / 2);
      } else if (go === 2) {
        // Somebody is there: a lamp turns behind the round hole of the giant over the title and looks for you.
        const [bx, , bh] = giants.slice(EYE * 4, EYE * 4 + 3);
        const w = giants[EYE * 4 + 1] * (1 - 0.16 * 0.66);
        Object.assign(beam, { x: bx + bh * 0.66 * stands[EYE * 4 + 1] + w * 0.16, y: y + stands[EYE * 4 + 3] * k - bh * 0.66 });
        hole(x, y0, 16, 60, 0.6);
        blow(0.9, 4.6);
        time.over(4.4, (v) => {
          beam.much = v < 1 ? Math.min(1, v * 7, (1 - v) * 4) : 0;
          beam.turn = Math.PI * (0.97 - 0.92 * smooth(v));
          lamps = beam.much;
        });
      } else {
        // The wind takes all of it: for two breaths a cold, clear evening, and the giants are awake. Then the dust comes home.
        const me = ++clear.go;
        const far = s.width * 1.35;
        Object.assign(clear, { x, y: y0, back: -400 * k });
        blow(2.6, 2.2);
        time.over(1.5, (v) => me === clear.go && (clear.r = far * smooth(v) ** 0.8));
        time.over(1.2, (v) => (lamps = v), 0.9);
        time.after(3.5, () => blow(2.4, 3));
        time.over(2.2, (v) => me === clear.go && (clear.back = -160 * k + (reach + 420 * k) * smooth(v)), 3.6);
        time.over(0.1, (v) => {
          if (v === 1 && me === clear.go) Object.assign(clear, { r: 0, back: -400 * k });
          lamps = 1 - v;
        }, 5.9);
      }
    },
    alone: () => blow(1, 6),
    step: (dt) => {
      pushed = Math.max(0, pushed - dt * 0.9);
      const now = Math.max(wind, pushed * 0.55);
      air += dt * now;
      return now > 0;
    },
    values: () => ({
      uTight: tight ? 1 : 0, uGeo: [s.still.left, y, k, s.still.width], uAir: air, uGust: [Math.max(wind, pushed * 0.4), 0, lamps], uDune: [crest, slope, s.ink.left + s.ink.width / 2, end],
      uClear: [clear.x, clear.y, clear.r, clear.back], uBeam: [beam.x, beam.y, beam.turn, beam.much], uSlabs: giants, uSlabsB: stands,
      uPic: [s.still.top + 0.62 * s.still.height, s.still.top + 0.8 * s.still.height],
    }),
  };
}

export const ORANGE_HAZE: SurfaceSpec = {
  id: "orange-haze",
  picture: "ilRyazdMJwN05exqhwK4tMKBYZs",
  // The man, traced on this still.
  people: [[0.4984, 0.4556], [0.4969, 0.4722], [0.4945, 0.4806], [0.4906, 0.4889], [0.4836, 0.4972], [0.4813, 0.5139], [0.4789, 0.5306], [0.4781, 0.5389], [0.4781, 0.5806], [0.4828, 0.5972], [0.4813, 0.6139], [0.4805, 0.6306], [0.4844, 0.6389], [0.4891, 0.6472], [0.4906, 0.6722], [0.493, 0.6889], [0.4938, 0.7035], [0.509, 0.7035], [0.505, 0.6889], [0.5062, 0.6722], [0.5094, 0.6472], [0.5195, 0.6389], [0.5195, 0.6], [0.5266, 0.5889], [0.5273, 0.5806], [0.525, 0.5472], [0.5219, 0.5222], [0.5211, 0.5056], [0.5195, 0.4972], [0.5125, 0.4889], [0.5094, 0.4806], [0.5109, 0.4639], [0.5094, 0.4556], [0.506, 0.45], [0.501, 0.45]],
  material: HAZE_MATERIAL,
  uniforms: { uGeo: "vec4", uTight: "float", uAir: "float", uGust: "vec3", uDune: "vec4", uClear: "vec4", uBeam: "vec4", uSlabs: `vec4[${SLABS}]`, uSlabsB: `vec4[${SLABS}]`, uPic: "vec2" },
  letters: "mine",
  heal: 6,
  rim: 0.34,
  alone: [0.4, 16, 28],
  follow: true,
  play,
};
