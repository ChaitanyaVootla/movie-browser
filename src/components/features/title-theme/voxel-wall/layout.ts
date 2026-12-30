/** Where the wall, the title and the egg stand (pure). */
import { clamp, type Rect } from "../kit/geometry";
import { boxDistance, type SurfaceScene } from "../kit/surface";
import { newPose, type Pose } from "./cubes";
import { egg, LOW_TITLE, TALL_TITLE, type Words } from "./letters";

/** Where his headset begins, where the light in it is and where his chin ends, in shares of the still. */
const HEAD = 0.205;
const EYES = [0.5, 0.36] as const;
const CHIN = 0.87;
/** How far letters stand out, in cubes. */
const LETTER = 3;

/** A hero higher than it is wide enough: the picture is on top and the title under it, as on a phone. */
const upright = (s: { width: number; height: number }): boolean => s.width < 768 || (s.width < 1100 && s.width < s.height * 1.7);

/** The still, `natural` wide where the page hangs it at the right: how it has to stand so that title and texts do not lie on his face. */
export function aside(width: number, height: number, natural: number): { scale: number; down: number } | null {
  if (width < 768) return { scale: 1, down: -26 };
  if (upright({ width, height })) return { scale: (0.7 * width) / natural, down: -50 };
  const scale = Math.max(0.78, (width - 610) / ((1 - HEAD) * natural));
  return scale < 0.97 ? { scale, down: 0 } : null;
}

export interface Plan {
  /** Css px a cube. */
  size: number;
  cols: number;
  rows: number;
  /** Top left corner of the first cube. */
  left: number;
  up: number;
  words: Words;
  /** Column and row where the title begins. */
  at: readonly [number, number];
  /** The egg: middle (css px) and height in cubes. */
  egg: { x: number; y: number; high: number; beside: boolean };
  /** To the right: no cube is missing up to here, no cube is left from here on. Then the same upwards. Css px. */
  from: readonly [looseX: number, wholeX: number, looseY: number, wholeY: number];
  /** Everything runs towards this point; how far away it is. Css px. */
  eye: readonly [number, number, number];
}

const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const scatter = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Smooth noise 0..1. */
const noise = (x: number, y: number): number => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  const row = (n: number) => scatter(i, n) * (1 - fx) + scatter(i + 1, n) * fx;
  return row(j) * (1 - fy) + row(j + 1) * fy;
};

type Scene = Pick<SurfaceScene, "width" | "height" | "phone" | "ink" | "still" | "texts">;

export function planFor(s: Scene): Plan {
  const text = s.texts.reduce((m, r) => (r.top > s.ink.top ? Math.min(m, r.top) : m), 1e5);
  const line = Math.min(text, s.ink.top + s.ink.height + 40) - (s.phone ? 11 : 14);
  const flat = upright(s);
  const { still } = s;
  const words = flat ? LOW_TITLE : TALL_TITLE;
  const eye = [still.left + EYES[0] * still.width, -s.height * (flat ? 0.1 : 0.3), s.phone ? 620 : 1050] as const;
  // What stands out moves away from the eye: that much room it needs below and at the left.
  const out = (size: number, d: number) => (size * LETTER * d) / eye[2];
  const head = still.left + HEAD * still.width;
  const chin = still.top + CHIN * still.height;
  const [wide, high] = flat ? [s.width - (s.phone ? 28 : 64), line - Math.min(chin, line - 80)] : [Math.max(head, s.width * 0.5) - s.ink.left, line - 56];
  const fit = Math.min(wide / words.cols, high / (words.rows + (LETTER * (line - eye[1])) / eye[2]));
  // Whole px on big screens: the joints stay sharp.
  const size = s.phone ? clamp(Math.floor(fit * 2) / 2, 3, 6) : clamp(Math.floor(fit), 4, 14);
  const x = s.phone ? (s.width - size * words.cols) / 2 : s.ink.left + out(size, eye[0] - s.ink.left);
  const y = line - out(size, line - eye[1]) - size * words.rows;
  const at = [Math.ceil(x / size), Math.ceil(y / size)] as const;
  const [left, up] = [x - at[0] * size, y - at[1] * size];
  const right = x + size * words.cols;
  const foot = still.top + still.height;
  const [looseX, wholeX] = s.phone ? [-1e4, -9999] : [Math.max(flat ? still.left + 6 : right + size * 4, head - Math.max(150, size * 20)), head - (flat ? 8 : 0)];
  const [looseY, wholeY] = flat ? [y - size, y - size * 5] : foot < s.height - 8 ? [foot - 6, foot - 70] : [1e4, 9999];
  const room = head - right;
  const beside = !flat && room > size * 24;
  const tall = beside ? Math.min(34, Math.floor((line - 40) / size)) : flat ? 25 : words.rows;
  return {
    size, left, up, words, at, eye,
    from: [looseX, wholeX, looseY, wholeY],
    cols: Math.ceil(((looseY < s.height ? s.width : Math.min(s.width, wholeX)) - left) / size),
    rows: Math.ceil((s.height - up) / size),
    egg: { x: beside ? right + room * 0.47 : x + (size * words.cols) / 2, y: line - (tall * size) / 2 - (beside ? 0 : size * 2), high: tall, beside },
  };
}

/** How far a point is in the picture: 0 where the first cubes are missing .. 1 where the last one is gone. */
export const intoPicture = ({ from: [lx, wx, ly, wy] }: Pick<Plan, "from">, x: number, y: number): number => Math.min((x - lx) / (wx - lx), (ly - y) / (ly - wy));

/** The wall at rest, the wall with the egg, and how freely each cube moves. */
export function posesFor(s: Scene, p: Plan): { title: Pose; egg: Pose; free: Float32Array } {
  const n = p.cols * p.rows;
  const [title, shown] = [newPose(n), newPose(n)];
  const free = new Float32Array(n);
  const block: Rect = { left: p.left + p.at[0] * p.size, top: p.up + p.at[1] * p.size, width: p.words.cols * p.size, height: p.words.rows * p.size };
  const letter = (i: number, j: number): number => {
    const [x, y] = [i - p.at[0], j - p.at[1]];
    return x >= 0 && y >= 0 && x < p.words.cols && y < p.words.rows ? p.words.bits[y * p.words.cols + x] : 0;
  };
  for (let j = 0, k = 0; j < p.rows; j++) {
    for (let i = 0; i < p.cols; i++, k++) {
      const [x, y] = [p.left + (i + 0.5) * p.size, p.up + (j + 0.5) * p.size];
      const texts = s.texts.reduce((m, r) => Math.min(m, boxDistance(r, x, y)), 1e5);
      const quiet = smooth(0, p.size * 9, texts);
      free[k] = 0.22 + 0.78 * quiet;
      // Single cubes stand out farther and farther into the picture.
      const into = intoPicture(p, x, y);
      const there = into <= 0 || scatter(i + 7, j + 3) > smooth(0.12, 1, into) * 1.02;
      const away = boxDistance(block, x, y) / p.size;
      // Blocks of a city seen from above, in whole steps; none near the title and the texts.
      const wild = noise(i / 7.3, j / 6.1) * 0.62 + noise(i / 2.7 + 40, j / 2.9) * 0.38;
      const step = Math.round(clamp((wild - 0.42) * 3.1, 0, 1) * 4) * 0.8;
      const calm = smooth(0.8, 8, away) * quiet * (1 - smooth(0.55, 1, into));
      const base = p.size * (step * calm + 0.12 * scatter(i, j) * quiet);
      let near = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (letter(i + a, j + b)) near = Math.max(near, 1 - Math.hypot(a, b) / 3);
      const is = letter(i, j);
      title.high[k] = is ? p.size * LETTER : base;
      title.show[k] = is ? 1 : there ? 0.9 * near : -1;

      const e = egg((x - p.egg.x) / p.size, (y - p.egg.y) / p.size, p.egg.high);
      // Terraces round the egg, each a step lower.
      const ring = Math.hypot((x - p.egg.x) / 0.8, y - p.egg.y) / (p.size * p.egg.high * 0.5);
      const terrace = p.size * 0.55 * Math.max(0, 4 - Math.floor((ring - 0.95) * 6)) * quiet;
      const stays = is && p.egg.beside;
      shown.high[k] = e ? p.size * (1.2 + 0.24 * p.egg.high * e.round) : stays ? p.size * LETTER : there ? Math.max(base * 0.4, terrace) : 0;
      shown.show[k] = e ? 0 : stays ? 1 : title.show[k] < 0 ? -1 : p.egg.beside ? Math.max(0, title.show[k]) : 0;
      shown.dye[k] = e ? e.kind + 0.95 : stays ? 4.6 : 0;
    }
  }
  return { title, egg: shown, free };
}
