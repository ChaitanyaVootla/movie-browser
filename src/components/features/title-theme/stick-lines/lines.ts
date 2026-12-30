/** Lines in the ground: what the hand draws, and how somebody answers. Points in css px. */
import { clamp, type Point, type Rect, type Rng } from "../kit";

/** One short piece of a line; `until` = second at which the wind has it. */
export interface Piece { ax: number; ay: number; bx: number; by: number; w: number; until: number }
/** Seconds the wind needs for one piece. */
export const SMOOTHING = 1.3;
export const STEP = 7;
const TURN = Math.PI * 2;

export const lengthOf = (p: readonly Point[]): number => p.reduce((sum, b, i) => (i ? sum + Math.hypot(b.x - p[i - 1].x, b.y - p[i - 1].y) : 0), 0);

/** The same way in even steps of `step`, its corners rounded. */
export function even(path: readonly Point[], step = STEP, rounds = 3): Point[] {
  let p = path.slice();
  for (let round = 0; round < rounds; round++) p = p.map((q, i) => (i && i < p.length - 1 ? { x: (p[i - 1].x + 2 * q.x + p[i + 1].x) / 4, y: (p[i - 1].y + 2 * q.y + p[i + 1].y) / 4 } : q));
  const out: Point[] = p.length ? [p[0]] : [];
  let rest = step;
  for (let i = 1; i < p.length; i++) {
    const long = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    let at = rest;
    for (; at <= long; at += step) out.push({ x: p[i - 1].x + ((p[i].x - p[i - 1].x) * at) / long, y: p[i - 1].y + ((p[i].y - p[i - 1].y) * at) / long });
    rest = at - long;
  }
  return out;
}

/** A line that rolls itself in: it begins at `from` going along `angle`; `side` 1 turns right. */
export function curl(from: Point, angle: number, r: number, side: 1 | -1, turns = 1.7): Point[] {
  const out: Point[] = [];
  const c = { x: from.x + Math.cos(angle + (side * Math.PI) / 2) * r, y: from.y + Math.sin(angle + (side * Math.PI) / 2) * r };
  const n = Math.max(8, Math.ceil((turns * TURN * r * 0.6) / STEP));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = angle - (side * Math.PI) / 2 + side * turns * TURN * k;
    const now = r * (1 - 0.86 * k ** 0.85);
    out.push({ x: c.x + Math.cos(a) * now, y: c.y + Math.sin(a) * now });
  }
  return out;
}

/** What the other one draws to a line: it winds round it like ivy and rolls itself in at the end. To a dot: a curl round it. */
export function answer(path: readonly Point[], rng: Rng, size: number): Point[] {
  const way = even(path);
  const long = way.length * STEP;
  const side = rng() < 0.5 ? 1 : -1;
  if (long < 70 * size) {
    const c = way[0] ?? path[0];
    const a = rng() * TURN;
    const r = 34 * size;
    return even([...curl({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, a + (side * Math.PI) / 2, r, side, 1.9)].reverse());
  }
  const wave = clamp(long / Math.max(1, Math.round(long / (150 * size))), 90 * size, 260 * size);
  const high = 25 * size;
  const out = way.map((p, i) => {
    const [a, b] = [way[Math.max(0, i - 2)], way[Math.min(way.length - 1, i + 2)]];
    const t = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const s = i * STEP;
    const off = side * high * (0.35 + 0.65 * Math.min(1, s / wave)) * Math.cos((s / wave) * TURN);
    return { x: p.x - ((b.y - a.y) / t) * off, y: p.y + ((b.x - a.x) / t) * off };
  });
  const [a, b] = [out[Math.max(0, out.length - 4)], out[out.length - 1]];
  return even([...out, ...curl(b, Math.atan2(b.y - a.y, b.x - a.x), (30 + 14 * rng()) * size, side, 1.6).slice(1)]);
}

/** A garland of loops round an ellipse, from angle `a0` to `a1`: `loops` of them, `r` big. */
export function garland(c: Point, rx: number, ry: number, a0: number, a1: number, loops: number, r: number): Point[] {
  const n = Math.ceil((loops * TURN * r + Math.abs(a1 - a0) * Math.max(rx, ry)) / STEP);
  return even(Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const a = a0 + (a1 - a0) * k;
    const turn = k * loops * TURN * Math.sign(a1 - a0);
    const now = r * (0.84 + 0.16 * Math.sin(k * 9.4 + 1));
    return { x: c.x + Math.cos(a) * rx + Math.cos(turn) * now, y: c.y + Math.sin(a) * ry + Math.sin(turn) * now };
  }));
}

/** A wreath of loops along a frame with round corners (top left, top right, bottom right, bottom left), from its foot on the left round to it again. `big` = how big a loop may be there. */
export function wreath(r: Rect, corners: readonly [number, number, number, number], big: (p: Point) => number): Point[] {
  const [right, bottom] = [r.left + r.width, r.top + r.height];
  const [tl, tr, br, bl] = corners;
  const arc = (x: number, y: number, q: number, a: number): Point[] => Array.from({ length: 13 }, (_, i) => ({ x: x + Math.cos(a + (i * Math.PI) / 24) * q, y: y + Math.sin(a + (i * Math.PI) / 24) * q }));
  const base = even([...arc(r.left + tl, r.top + tl, tl, Math.PI), ...arc(right - tr, r.top + tr, tr, -Math.PI / 2), ...arc(right - br, bottom - br, br, 0), ...arc(r.left + bl, bottom - bl, bl, Math.PI / 2), { x: r.left, y: r.top + tl }], 2, 0);
  const from = base.findIndex((p) => p.y >= bottom - 1);
  const way = [...base.slice(from), ...base.slice(0, from)];
  let turn = 0;
  return even(way.map((p, i) => {
    const [a, b] = [way[Math.max(0, i - 3)], way[Math.min(way.length - 1, i + 3)]];
    const t = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [tx, ty, q] = [(b.x - a.x) / t, (b.y - a.y) / t, big(p)];
    // Where there is little room it is a wave, else it loops.
    turn += 2 / (q * (q < 15 ? 1.25 : 0.66));
    return { x: p.x + (tx * Math.cos(turn) - ty * Math.sin(turn)) * q, y: p.y + (ty * Math.cos(turn) + tx * Math.sin(turn)) * q };
  }), STEP, 1);
}

/** Somebody's stick on its way along a path. */
interface Pen { path: Point[]; at: number; done: number; speed: number; w: number; until: number; from: number; over: boolean }

export class Lines {
  list: Piece[] = [];
  private pens: Pen[] = [];
  changed = true;

  add(a: Point, b: Point, w: number, until: number): void {
    this.list.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, w, until });
    this.changed = true;
  }

  whole(path: readonly Point[], w: number, until: number): void {
    path.forEach((p, i) => i && this.add(path[i - 1], p, w, until));
  }

  /** It is drawn from second `from` on, in `seconds`; `over`: also where it is not free. */
  draw(path: Point[], w: number, from: number, seconds: number, until: number, over = false): void {
    if (path.length > 1) this.pens.push({ path, at: 0, done: 0, speed: ((path.length - 1) * STEP) / seconds, w, until, from, over });
  }

  /** Nobody draws any more; what `pick` says is smoothed from its second on. */
  smooth(pick: (p: Piece) => number | null, stop = false): void {
    if (stop) this.pens = [];
    for (const p of this.list) p.until = Math.min(p.until, pick(p) ?? Infinity);
  }

  get drawing(): boolean {
    return this.pens.length > 0;
  }

  /** `tip` hears of every new piece; none is drawn where it is not `free`. True while something changes. */
  step(now: number, dt: number, tip: (a: Point, b: Point, w: number) => void, free: (p: Point) => boolean = () => true): boolean {
    for (const pen of this.pens) {
      if (now < pen.from) continue;
      // It begins and ends slowly, and slows down where the way turns.
      const long = (pen.path.length - 1) * STEP;
      const [i, share] = [Math.min(pen.path.length - 2, pen.done), pen.at / long];
      const [a, b, c] = [pen.path[Math.max(0, i - 2)], pen.path[i], pen.path[Math.min(pen.path.length - 1, i + 2)]];
      const bend = Math.abs(Math.atan2((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)));
      pen.at += pen.speed * dt * (1.35 - 0.8 * Math.min(1, bend)) * Math.min(1, 0.35 + share * 9, 0.4 + (1 - share) * 7);
      for (; pen.done < pen.path.length - 1 && (pen.done + 1) * STEP <= pen.at; pen.done++) {
        const [p, q] = [pen.path[pen.done], pen.path[pen.done + 1]];
        if (!pen.over && !free(q)) continue;
        this.add(p, q, pen.w * (0.86 + 0.2 * Math.sin(pen.done * 0.31)), pen.until);
        tip(p, q, pen.w);
      }
    }
    this.pens = this.pens.filter((p) => p.done < p.path.length - 1);
    const before = this.list.length;
    this.list = this.list.filter((p) => p.until > now);
    const fading = this.list.some((p) => p.until - now < SMOOTHING);
    if (fading || before !== this.list.length) this.changed = true;
    return this.pens.length > 0 || fading;
  }
}
