/** Arcane: the picture goes on as wet oil paint. Everything the hand does stays paint. */
import { clamp, smoothstep, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MOST_PULSES, OIL_MATERIAL } from "./oil.glsl";

/** Where the braid leaves the still on the left, a share of its height. */
const BRAID = 0.2;
/** Css px between the title and the picture. */
export const GAP = 34;
/** What of the still stands there: its left border, on narrow screens the tips of her hair. */
export const beside = (width: number): number => (width < 1100 ? 0.272 : 0);
const VOLT = [0.55, 0.88, 1] as const;

interface Pulse {
  x: number;
  y: number;
  /** Css px it runs, seconds it takes, how bright. */
  far: number;
  long: number;
  much: number;
  at: number;
}

/** A pulse after `u` of its time: how far it has come (a share) and how bright it still is. */
export const pulseAt = (u: number): { far: number; much: number } => ({ far: 1 - (1 - clamp(u, 0, 1)) ** 1.8, much: smoothstep(0, 0.06, u) * (1 - smoothstep(0.55, 1, u)) });

export function lanesOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.6, 1.3);
  const right = s.ink.left + s.ink.width;
  if (s.phone) return { k, x: s.width, y: s.still.top + 0.8 * s.still.height, fan: 1, calm: { x: s.width * 2, y: s.ink.top }, wide: 0 };
  // On narrow screens the paint begins beside the title, in the middle of the still, where her hair is.
  const x = Math.max(s.still.left, right + GAP);
  return { k, x, y: s.still.top + BRAID * s.still.height, fan: 1, calm: { x: Math.max(right + 20 * k, x - 4 * k), y: s.ink.top - 6 * k }, wide: 1 };
}

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const at = lanesOf(s);
  const { k } = at;
  let pulses: Pulse[] = [];
  const whirl = { x: s.width * 0.3, y: s.height * 0.4, turn: 0, reach: 300 * k };
  let sweep = 0;

  const pulse = (x: number, y: number, far: number, long: number, much: number) => {
    pulses.push({ x, y, far, long, much, at: now() });
    if (pulses.length > MOST_PULSES) pulses.splice(0, pulses.length - MOST_PULSES);
    time.over(long, () => undefined);
  };
  const sparks = (x: number, y: number, n: number, speed: number, angle = -Math.PI / 2, spread = 3.1) =>
    bits.throw({ kind: "spark", n, x, y, wide: 6 * k, size: [1.4 * k, 3.6 * k], speed, angle, spread, color: VOLT, life: 0.6 });
  /** A stroke that draws itself. */
  const draw = (path: (u: number) => Point, long: number, r: number, delay = 0) => {
    let last = path(0);
    time.over(long, (u) => {
      const p = path(u);
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 16));
      for (let i = 1; i <= n; i++) {
        const [a, b] = [(i - 1) / n, i / n];
        field.stroke(last.x + (p.x - last.x) * a, last.y + (p.y - last.y) * a, last.x + (p.x - last.x) * b, last.y + (p.y - last.y) * b, r, 9);
      }
      last = p;
    }, delay);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const r = (22 + 9 * Math.min(1, speed / 1800)) * k;
      field.stroke(from.x, from.y, to.x, to.y, r, 9);
      if (speed > 700 && rng() < 0.3) sparks(to.x, to.y, 2, 150 * k, Math.atan2(to.y - from.y, to.x - from.x), 0.7);
      sweep += Math.hypot(to.x - from.x, to.y - from.y);
      if (sweep > 240 * k) {
        sweep = 0;
        pulse(to.x, to.y, 190 * k, 0.8, 0.9);
      }
    },
    click: (go, x, y) => {
      sparks(x, y, 16, 260 * k);
      if (go === 1) {
        // A dab with a full brush, and it bursts.
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + rng();
          const far = (44 + 34 * rng()) * k;
          draw((u) => ({ x: x + Math.cos(a + u * 1.9) * far * (0.25 + 0.75 * u), y: y + Math.sin(a + u * 1.9) * far * (0.25 + 0.75 * u) }), 0.3, 13 * k, i * 0.03);
        }
        pulse(x, y, 520 * k, 1.5, 1.3);
      } else if (go === 2) {
        // Two brushes, one of each colour, pass each other on the way through the hand.
        const [l, rr] = [16 * k, Math.max(at.x - 16 * k, s.phone ? s.width - 16 : 0)];
        const bow = (px: number) => 26 * k * Math.sin((px / Math.max(1, rr)) * Math.PI);
        const top = clamp(y, 40 * k, s.height - 50 * k);
        draw((u) => ({ x: rr + (l - rr) * u, y: top - 17 * k - bow(rr + (l - rr) * u) }), 0.8, 25 * k);
        draw((u) => ({ x: l + (rr - l) * u, y: top + 20 * k - bow(l + (rr - l) * u) }), 0.8, 25 * k, 0.16);
        pulse(rr, top, rr, 1.4, 1.2);
        pulse(l, top, rr, 1.5, 1.2);
      } else {
        // Both colours are stirred into one whirl; then it turns back and every stroke lies where it lay.
        whirl.x = clamp(x, s.width * 0.08, s.phone ? s.width * 0.9 : at.x - 90 * k);
        whirl.y = clamp(y, s.height * 0.16, s.height * 0.62);
        whirl.reach = (s.phone ? 200 : 330) * k;
        time.over(1.7, (u) => (whirl.turn = 7.2 * (1 - (1 - u) ** 2.4)));
        time.over(2.1, (u) => (whirl.turn = 7.2 * (1 - u * u * (3 - 2 * u))), 2.2);
        for (let i = 0; i < 5; i++) time.after(i * 0.42, () => {
          pulse(whirl.x, whirl.y, 620 * k, 1.5, 1.35);
          sparks(whirl.x + (rng() - 0.5) * 240 * k, whirl.y + (rng() - 0.5) * 150 * k, 10, 300 * k);
        });
      }
    },
    alone: () => {
      const l = at.x - 30 * k;
      pulse(s.phone ? s.width * 0.9 : l, at.y, 640 * k, 2.4, 1);
      if (!s.phone) sparks(l, at.y, 7, 130 * k, Math.PI, 0.9);
    },
    values: () => {
      const t = now();
      pulses = pulses.filter((p) => t - p.at < p.long);
      const four = pulses.map((p) => {
        const u = pulseAt((t - p.at) / p.long);
        return [p.x, p.y, p.far * u.far, p.much * u.much];
      });
      while (four.length < MOST_PULSES) four.push([0, 0, 0, 0]);
      return {
        uK: k, uLane: [at.x, at.y, at.fan], uCalm: [at.calm.x, at.calm.y], uWide: at.wide, uCharge: 1,
        uWhirl: [whirl.x, whirl.y, whirl.turn, whirl.reach], uPulse: four.flat(),
      };
    },
  };
}

export const WET_OIL: SurfaceSpec = {
  id: "wet-oil",
  picture: "5cvnxEHT3e39DvT6ARw4GNCFrB0",
  // From where her arm begins to the right border: the two of them, without the end of the braid.
  people: [[0.31, 0.7], [0.3, 0.3], [0.29, 0.12], [0.34, 0.04], [0.5, 0.03], [0.62, 0.1], [0.7, 0.12], [0.82, 0.07], [1, 0.1], [1, 1], [0.31, 1]],
  material: OIL_MATERIAL,
  uniforms: { uK: "float", uLane: "vec3", uCalm: "vec2", uWide: "float", uCharge: "float", uWhirl: "vec4", uPulse: `vec4[${MOST_PULSES}]` },
  letters: "mine", heal: 16, rim: 0.35, alone: [0.4, 16, 28],
  play,
};
