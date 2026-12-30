import { clamp, type Point } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { CHANNELS } from "../kit/surface/field";
import { Burst, BURSTS } from "./burst";
import { EDGE, MATERIAL } from "./material";

export const PICTURE = "y6IHUKleghkKuNid5DYbsRmcAyZ";
/** Where the paper begins left of his fist, in shares of the still: the page is torn open from there on. */
export const RIM = 0.2;

const FIST = [0.365, 0.475] as const;
const RAD = Math.PI / 180;
/** Slices of the great hole, desktop: from this angle on (0 = left, + = up), foot from the fist, length of the bent paper; at 960 px of still. */
const SLICES: readonly (readonly [from: number, foot: number, long: number])[] = [
  [-92, 262, 96], [-62, 214, 128], [-33, 180, 84], [-10, 158, 104], [15, 172, 118], [40, 206, 74], [62, 236, 92],
];
const LAST = 88;

/** One slice: where it begins, its foot from the middle, how long the paper lies there, its seed. */
export interface Slice {
  at: number;
  foot: number;
  long: number;
  seed: number;
}

export interface Hole {
  /** Middle of the hole, the way to the middle of the page from there, the slices and where the last ends. */
  mid: Point;
  way: Point;
  slices: readonly Slice[];
  end: number;
}

/** The hole he came through: a ring of torn flaps around his fist; on a phone the lower edge of the picture. */
export function holeOf(s: SurfaceScene): Hole {
  const { still, ink, width: w } = s;
  if (s.phone) {
    const low = Math.min(still.top + still.height * 0.84, ink.top - 30);
    const [far, wide] = [560, (w / 2 + 30) / 560];
    const n = EDGE - 1;
    const slices = Array.from({ length: n }, (_, i): Slice => ({
      at: -wide + (2 * wide * (i + (i ? 0.22 * Math.sin(i * 2.4) : 0))) / n,
      foot: far + 7 * Math.sin(i * 2.1), long: [24, 34, 26, 38, 28, 36, 25][i], seed: (i * 0.37 + 0.11) % 1,
    }));
    return { mid: { x: w / 2, y: low - far }, way: { x: 0, y: 1 }, slices, end: wide };
  }
  const k = still.width / 960;
  const mid = { x: still.left + FIST[0] * still.width, y: still.top + FIST[1] * still.height };
  const slices = SLICES.map(([from, foot, long], i): Slice => {
    const middle = ((from + (SLICES[i + 1]?.[0] ?? LAST)) / 2) * RAD;
    // Nothing lies on the title or on a text.
    const y = mid.y - Math.sin(middle) * (foot + long * 0.8) * k;
    const right = Math.max(...[ink, ...s.texts].filter((t) => y > t.top - 30 && y < t.top + t.height + 30).map((t) => t.left + t.width), -1e4);
    const free = (mid.x - right - 14) / Math.cos(middle) - foot * k;
    return { at: from * RAD, foot: foot * k, long: clamp(long * k, 20, Math.max(20, free)), seed: (i * 0.37 + 0.11) % 1 };
  });
  return { mid, way: { x: -1, y: 0 }, slices, end: LAST * RAD };
}

/** Where a blow from behind meets paper: the point itself, or for one in the hole the page beyond its edge. */
export function onPage(hole: Hole, x: number, y: number, r: number): Point {
  const [dx, dy] = [x - hole.mid.x, y - hole.mid.y];
  const turn = Math.atan2(hole.way.x * dy - hole.way.y * dx, dx * hole.way.x + dy * hole.way.y);
  const [first, last] = [hole.slices[0].at, hole.end];
  const t = clamp(turn, first * 0.62, last * 0.62);
  const slice = [...hole.slices].reverse().find((one) => t >= one.at) ?? hole.slices[0];
  const least = slice.foot + r * 1.15;
  if (turn > first && turn < last && Math.hypot(dx, dy) >= least) return { x, y };
  return {
    x: hole.mid.x + (hole.way.x * Math.cos(t) - hole.way.y * Math.sin(t)) * least,
    y: hole.mid.y + (hole.way.y * Math.cos(t) + hole.way.x * Math.sin(t)) * least,
  };
}

const ease = (k: number): number => k * k * (3 - 2 * k);

function play({ scene: s, field, bits, time, rng, toLetters }: Stage): Play {
  const { width: w, height: h, phone, still } = s;
  const k = still.width / 960;
  const hole = holeOf(s);
  const fist = { x: still.left + FIST[0] * still.width, y: still.top + FIST[1] * still.height };
  const size = phone ? 40 : 70;
  const reach = Math.hypot(Math.max(fist.x, w - fist.x), h) + 160;
  const NONE = -9999;
  let bursts: Burst[] = [];
  let clock = 0;
  let gust = 0;
  let glow = 1;
  let blast = 0;
  let busy = false;
  let print = [NONE, NONE, NONE, 0];
  let wave = [0, 0, 0, 0];
  const push = { x: w * 0.3, y: h * 0.4, tx: 0, ty: 0, up: 0, idle: 9 };

  /** The cells the title stands on: there the sheet is smooth again within two seconds. */
  const under: number[] = [];
  for (let j = 0; j < field.rows; j++) for (let i = 0; i < field.cols; i++) if (toLetters((i + 0.5) * field.cell, (j + 0.5) * field.cell) < 12) under.push((j * field.cols + i) * CHANNELS);
  const smoothTitle = (dt: number) => {
    if (!field.used) return;
    const keep = Math.exp(-dt * 1.9);
    for (const at of under) if (field.data[at] !== 0) field.data[at] = Math.abs(field.data[at]) < 0.03 ? 0 : field.data[at] * keep;
    field.dirty = { from: 0, to: field.rows - 1 };
  };

  const scraps = (x: number, y: number, n: number, speed: number, angle: number, spread: number) => {
    bits.throw({ kind: "crumb", n, x, y, wide: 14, size: [1.6, phone ? 3.4 : 5.4], speed, angle, spread, color: [0.93, 0.91, 0.84], life: 1.6 });
    bits.throw({ kind: "crumb", n: Math.ceil(n * 0.6), x, y, wide: 14, size: [1.4, phone ? 2.6 : 4.2], speed: speed * 0.8, angle, spread, color: [0.14, 0.36, 0.78], life: 1.6 });
  };
  const ring = (x: number, y: number, from: number, to: number, strength: number, seconds: number) =>
    time.over(seconds, (t) => {
      const e = 1 - (1 - t) ** 2;
      wave = [x, y, from + (to - from) * e, t < 1 ? strength * (1 - t) ** 0.7 : 0];
    });
  const blow = (strength: number, seconds: number) => time.over(seconds, (t) => (gust = t < 1 ? strength * Math.sin(Math.PI * Math.sqrt(t)) : 0));

  const punch = (x: number, y: number, r: number, delay = 0) =>
    time.after(delay, () => {
      const at = onPage(hole, x, y, r);
      if (bursts.length >= BURSTS) bursts = bursts.slice(1);
      bursts.push(new Burst(at.x, at.y, r, between(rng, 0.05, 0.95), between(rng, 8, 9)));
      push.up = 0;
      time.after(0.09, () => {
        scraps(at.x, at.y, phone ? 8 : 14, 420, -Math.PI / 2, 2.4);
        ring(at.x, at.y, r * 0.8, r * 6, 0.62, 0.9);
      });
    });

  const everything = () => {
    busy = true;
    blow(1.2, 2.6);
    time.over(0.5, (t) => (blast = ease(t)));
    time.over(1.4, (t) => (blast = 1 - ease(t)), 1.5);
    time.over(0.4, (t) => (glow = 1 + 0.3 * ease(t)));
    time.over(1.6, (t) => (glow = 1.3 - 0.3 * ease(t)), 3.4);
    // One blow: the sheet is flat, everything somebody printed on it flies off to the far side.
    const start = phone ? 60 : 130 * k;
    time.over(1.15, (t) => {
      const e = 0.35 * t + 0.65 * t * t;
      print = [start + (reach - start) * e, NONE, NONE, 0];
      wave = [fist.x, fist.y, print[0], t < 1 ? 1.5 * (1 - 0.6 * t) : 0];
      for (const b of bursts) if (Math.hypot(b.x - fist.x, b.y - fist.y) < print[0] + b.r) b.shut(0.16);
    }, 0.06);
    const away = Math.atan2(hole.way.y, hole.way.x);
    for (let i = 0; i < 5; i++)
      time.after(0.08 + i * 0.13, () => {
        const [x, y] = phone ? [w * between(rng, 0.1, 0.9), hole.mid.y + hole.slices[0].foot] : [fist.x - (170 + i * 90) * k, h * between(rng, 0.15, 0.85)];
        scraps(x, y, 7, 900, away, 0.5);
        bits.throw({ kind: "drop", n: phone ? 8 : 14, x, y, wide: 60 * k + 20, size: [1.5, phone ? 3.6 : 6], speed: 900, angle: away - 0.15, spread: 0.42, color: [0.03, 0.09, 0.32], life: 1.4 });
      });
    time.after(1.2, () => {
      field.data.fill(0);
      field.dirty = { from: 0, to: field.rows - 1 };
    });
    // Then somebody draws it again: lines, blue, dots.
    time.over(1.5, (t) => (print[1] = start + (reach + 80 - start) * ease(t)), 2.9);
    time.over(1.5, (t) => (print[2] = start + (reach + 160 - start) * ease(t)), 3.8);
    time.over(0.9, (t) => (print[3] = ease(t)), 4.7);
    time.after(5.7, () => {
      print = [NONE, NONE, NONE, 0];
      busy = false;
    });
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (busy) return;
      const at = onPage(hole, to.x, to.y, 10);
      const there = Math.hypot(at.x - to.x, at.y - to.y) < 1;
      [push.tx, push.ty] = [to.x, to.y];
      if (push.up < 0.05) [push.x, push.y] = [to.x, to.y];
      push.idle = there ? 0 : 9;
      if (!there) return;
      if (speed > 620) field.stroke(from.x, from.y, to.x, to.y, phone ? 48 : 92, clamp(speed / 1300, 0.5, 1.1));
      else if (speed < 330) {
        // A slow hand smooths it.
        const r = (phone ? 40 : 64) / field.cell;
        const [ci, cj] = [to.x / field.cell, to.y / field.cell];
        for (let j = Math.max(0, Math.floor(cj - r)); j < Math.min(field.rows, cj + r); j++)
          for (let i = Math.max(0, Math.floor(ci - r)); i < Math.min(field.cols, ci + r); i++)
            field.data[(j * field.cols + i) * CHANNELS] *= 0.86 + 0.14 * clamp(Math.hypot(i - ci, j - cj) / r, 0, 1);
        field.dirty = { from: 0, to: field.rows - 1 };
      }
    },
    click: (go, x, y) => {
      if (busy) return;
      if (go === 3) return everything();
      blow(0.5 + go * 0.2, 2);
      if (go === 1) return void punch(x, y, size * 1.12);
      // A hail of blows.
      const side = x > w * 0.3 ? -1 : 1;
      punch(x, y, size);
      punch(x + side * size * 2.1, y - size * 0.9, size * 0.8, 0.14);
      punch(x + side * size * 1.2, y + size * 1.55, size * 0.66, 0.27);
    },
    alone: () => {
      if (busy) return;
      blow(1, 4.2);
      ring(fist.x, fist.y, phone ? 70 : 150 * k, reach * 0.8, 0.5, 1.7);
      time.over(1.1, (t) => (glow = 1 + 0.32 * Math.sin(Math.PI * t)));
      const one = hole.slices[3];
      const [x, y] = phone ? [w * 0.4, hole.mid.y + one.foot] : [hole.mid.x - one.foot, hole.mid.y - 20];
      scraps(x, y, phone ? 5 : 9, phone ? 160 : 380, phone ? Math.PI / 2 : Math.PI + 0.35, 0.7);
    },
    step: (dt) => {
      clock += dt;
      smoothTitle(dt);
      push.idle += dt;
      const want = push.idle < 0.35 ? 1 : 0;
      push.up += (want - push.up) * (1 - Math.exp(-dt * (want ? 9 : 5)));
      if (push.up < 0.004) push.up = 0;
      const glide = 1 - Math.exp(-dt * 16);
      push.x += (push.tx - push.x) * glide;
      push.y += (push.ty - push.y) * glide;
      bursts = bursts.filter((b) => b.step(dt));
      return push.up > 0 || gust > 0 || bursts.some((b) => b.moves);
    },
    values: () => {
      const wind = (i: number) => gust * (0.42 + 0.58 * Math.sin(clock * (6.4 + 0.5 * i) + i * 1.9)) + 0.18 * gust * Math.sin(clock * 21 + i * 3);
      const edge = hole.slices.flatMap((one, i) => [one.at, one.foot, one.long * (1 + 0.22 * blast) * (1 - (0.4 - 0.28 * blast) * wind(i)), one.seed]);
      const all = Array.from({ length: BURSTS }, (_, i) => bursts[i]);
      return {
        uFist: [fist.x, fist.y], uMid: [hole.mid.x, hole.mid.y], uWay: [hole.way.x, hole.way.y], uK: phone ? 0.5 : k,
        uEdge: [...edge, hole.end, 0, 0, 0],
        uBurst: all.flatMap((b) => (b ? [b.x, b.y, b.r, b.there] : [0, 0, 0, 0])),
        uBurstB: all.flatMap((b, i) => (b ? [b.bulge, b.flap - 0.12 * wind(i + 3), b.seed, b.glow] : [0, 0, 0, 0])),
        uPrint: print, uWave: wave, uPush: [push.x, push.y, (phone ? 24 : 46) * push.up, phone ? 46 : 84], uGlow: glow,
        uGutter: phone ? [-9999, 0] : [s.ink.top * 0.6, (-s.ink.top * 0.44) / Math.max(1, hole.mid.x - hole.slices[3].foot)],
      };
    },
  };
}

/** My Hero Academia: the page of a comic, and he has just punched through it. */
export const PAPER_PUNCH: SurfaceSpec = {
  id: "paper-punch",
  picture: PICTURE,
  people: [
    [0.295, 0.42], [0.305, 0.385], [0.36, 0.35], [0.395, 0.335], [0.42, 0.37], [0.43, 0.46], [0.485, 0.45], [0.55, 0.42], [0.56, 0.24], [0.525, 0.16], [0.545, 0], [1, 0], [1, 1],
    [0.565, 1], [0.575, 0.9], [0.6, 0.83], [0.58, 0.78], [0.5, 0.75], [0.48, 0.6], [0.43, 0.6], [0.41, 0.635], [0.36, 0.63], [0.315, 0.57],
  ],
  letters: "mine",
  heal: 7,
  rim: 0,
  alone: [0.4, 21, 32],
  uniforms: {
    uFist: "vec2", uMid: "vec2", uWay: "vec2", uK: "float", uEdge: `vec4[${EDGE}]`, uBurst: `vec4[${BURSTS}]`, uBurstB: `vec4[${BURSTS}]`,
    uPrint: "vec4", uWave: "vec4", uPush: "vec4", uGlow: "float", uGutter: "vec2",
  },
  material: MATERIAL,
  play,
};
