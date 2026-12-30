/** What the title has to take: a letter sliced along the line, or shot through, then taped up. Pure; drawn by letters-paint.ts. */
import type { Point, Rect } from "../kit";

type Outline = readonly (readonly [number, number])[];
const box = (x0: number, x1: number): Outline => [[x0, -0.06], [x1, -0.06], [x1, 1.06], [x0, 1.06]];
/** The nine letters of the pinned logo, as shares of its box. The A's foot reaches under the D's serif. */
export const LETTERS: readonly Outline[] = [
  box(-0.02, 0.116),
  box(0.116, 0.21),
  [[0.21, -0.06], [0.3265, -0.06], [0.3265, 0.32], [0.335, 0.36], [0.335, 1.06], [0.21, 1.06]],
  [[0.3265, -0.06], [0.446, -0.06], [0.446, 1.06], [0.335, 1.06], [0.335, 0.36], [0.3265, 0.32]],
  box(0.446, 0.5655),
  box(0.5655, 0.6715),
  box(0.6715, 0.777),
  box(0.777, 0.886),
  box(0.886, 1.02),
];
/** Where the ink of each letter begins and ends. */
const SPANS: readonly (readonly [number, number])[] = [[0, 0.112], [0.12, 0.207], [0.213, 0.332], [0.328, 0.443], [0.449, 0.562], [0.569, 0.668], [0.675, 0.773], [0.781, 0.871], [0.901, 0.999]];

/** Solid metal in each letter, big enough for a hole (shares of the title's box). */
export const SOLID: readonly (readonly [number, number])[] = [[0.054, 0.17], [0.167, 0.16], [0.2715, 0.2], [0.387, 0.17], [0.51, 0.16], [0.6185, 0.17], [0.724, 0.17], [0.826, 0.84], [0.945, 0.17]];
/** Metal halfway up each letter, where a cut can be taped (share of the title's width). */
export const STEM: readonly number[] = [0.054, 0.158, 0.2715, 0.387, 0.498, 0.6185, 0.724, 0.803, 0.95];
export const middleX = (i: number): number => (SPANS[i][0] + SPANS[i][1]) / 2;

/** The letter under a point (layer px), or the nearest within `reach`; -1 = none. */
export function letterAt(ink: Rect, x: number, y: number, reach: number): number {
  if (y < ink.top - reach || y > ink.top + ink.height + reach) return -1;
  const u = (x - ink.left) / ink.width;
  let best = -1;
  let least = reach / ink.width;
  SPANS.forEach(([a, b], i) => {
    const d = Math.max(a - u, u - b, 0);
    if (d < least || (d === 0 && best < 0)) {
      best = i;
      least = d;
    }
  });
  return best;
}

/** Where a line from a to b first runs through a letter, with the middle of its way in it; null = it misses the title. */
export function crossed(ink: Rect, a: Point, b: Point): { letter: number; x: number; y: number } | null {
  const n = 60;
  let hit: { letter: number; x: number; y: number; n: number } | null = null;
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const y = a.y + ((b.y - a.y) * i) / n;
    const l = y > ink.top + ink.height * 0.12 && y < ink.top + ink.height * 0.88 ? letterAt(ink, x, y, 0.5) : -1;
    if (hit && l !== hit.letter) break;
    if (l < 0) continue;
    hit = hit ? { letter: l, x: hit.x + (x - hit.x) / (hit.n + 1), y: hit.y + (y - hit.y) / (hit.n + 1), n: hit.n + 1 } : { letter: l, x, y, n: 1 };
  }
  return hit && { letter: hit.letter, x: hit.x, y: hit.y };
}

export type Tape = "tape" | "cross" | "plaster";
export interface Damage {
  letter: number;
  kind: "slice" | "hole";
  /** On the cut or in the middle of the hole: px from the title's top left. */
  x: number;
  y: number;
  /** The cut's way, unit; it always runs down hill, and the upper piece slides that way. */
  dir: Point;
  tape: Tape;
  seed: number;
  /** Real seconds since the blow, and since the tape let go (-1 = it holds). */
  t: number;
  off: number;
}

/** The joke needs its beat: nothing happens at first. */
const BEAT = 0.42;
const SLID = 0.86;
const TAPED = 1.02;
const SLAP = 0.11;
export const DONE = 1.6;
const OFF = 0.55;

/** A cut nobody could slide on is no fun: at least 14, at most 58 degrees from level. */
export function slope(dir: Point): Point {
  let { x, y } = dir;
  if (y < 0) {
    x = -x;
    y = -y;
  }
  const side = x < 0 ? -1 : 1;
  const a = Math.min(1.01, Math.max(0.25, Math.atan2(y, Math.abs(x))));
  return { x: Math.cos(a) * side, y: Math.sin(a) };
}

const back = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

interface Piece {
  /** The upper piece: moved along the cut (shares of the letter's height), lifted off it (px), turned (rad). */
  along: number;
  gap: number;
  turn: number;
  /** The whole letter shakes (px). */
  shake: number;
  /** How far the tape is stuck on, 0..1, and how far it has fallen off. */
  tape: number;
  fall: number;
}
export function pieceNow(d: Damage): Piece {
  const { t, seed } = d;
  const shake = Math.sin(t * 92) * 2.2 * Math.exp(-t * 13) + (t > TAPED ? Math.sin((t - TAPED) * 88) * 2.6 * Math.exp(-(t - TAPED) * 15) : 0);
  const side = d.dir.x < 0 ? -1 : 1;
  const tape = Math.min(1, Math.max(0, (t - TAPED) / SLAP));
  const fall = d.off < 0 ? 0 : Math.min(1, d.off / OFF);
  if (d.kind === "hole") return { along: 0, gap: 0, turn: 0, shake: shake * 1.5, tape, fall };
  const k = Math.min(1, Math.max(0, (t - BEAT) / (SLID - BEAT)));
  // It gives, sticks, then goes.
  const slid = 0.36 * (k < 0.3 ? 0.12 * Math.sin((k / 0.3) * Math.PI * 0.5) : 0.12 + 0.88 * ((k - 0.3) / 0.7) ** 2);
  const turned = side * 0.13 * k * k;
  const b = Math.min(1, Math.max(0, (t - TAPED - SLAP * 0.4) / 0.2));
  const pull = b > 0 ? back(b) : 0;
  const home = fall > 0 ? 1 - fall * fall * (3 - 2 * fall) : 1;
  const crooked = { along: 0.055, turn: side * (0.034 + 0.02 * seed) };
  return {
    along: (slid + (crooked.along - slid) * pull) * home,
    gap: (0.6 + 0.8 * Math.min(1, t / 0.1) * (1 - pull * 0.5)) * home,
    turn: (turned + (crooked.turn - turned) * pull) * home,
    shake,
    tape,
    fall,
  };
}

/** Nothing about it moves any more. */
export const resting = (d: Damage): boolean => d.t >= DONE && d.off < 0;

/** Steps all of it; true while something moves. Healed letters leave the list. */
export function stepDamage(list: Damage[], dt: number): boolean {
  let busy = false;
  for (let i = list.length - 1; i >= 0; i--) {
    const d = list[i];
    if (d.t < DONE) busy = true;
    d.t += dt;
    if (d.off >= 0) {
      d.off += dt;
      busy = true;
      if (d.off > OFF) list.splice(i, 1);
    }
  }
  return busy;
}

/** Adds one; the letter's old wound goes with it, and the oldest of the others gives up its tape when there are too many. */
export function wound(list: Damage[], d: Omit<Damage, "t" | "off">, most: number): void {
  const same = list.findIndex((o) => o.letter === d.letter);
  if (same >= 0) list.splice(same, 1);
  list.push({ ...d, t: 0, off: -1 });
  const old = list.filter((o) => o.off < 0);
  if (old.length > most) old[0].off = 0;
}
