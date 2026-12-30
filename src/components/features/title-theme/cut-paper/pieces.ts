import { clamp } from "../kit/geometry";
import type { Rng } from "../kit/rng";

/** The camera takes twelve pictures a second; between them somebody moves the paper. */
export const TICK_S = 1 / 12;

export interface Pose {
  x: number;
  y: number;
  turn: number;
  /** How high over the sheet below, 0 = it lies. */
  lift: number;
}

export type Pace = "in" | "out" | "both";
const PACES: Record<Pace, (k: number) => number> = { in: (k) => k ** 2.2, out: (k) => 1 - (1 - k) ** 2.4, both: (k) => k * k * (3 - 2 * k) };

interface Way {
  from: Pose;
  to: Pose;
  ticks: number;
  wait: number;
  at: number;
  pace: Pace;
  hop: number;
}

/** A cut-out that is moved by hand from picture to picture: never quite straight, and it lies still in between. */
export class Cut implements Pose {
  x = 0;
  y = 0;
  turn = 0;
  lift = 0;
  private ways: Way[] = [];

  constructor(private readonly rng: Rng) {}

  get busy(): boolean {
    return this.ways.length > 0;
  }
  get away(): boolean {
    return this.x !== 0 || this.y !== 0 || this.turn !== 0;
  }
  /** Moves there in so many pictures, after `wait` more; `hop` = how high it is lifted on the way. */
  go(to: Partial<Pose>, ticks: number, { wait = 0, pace = "both", hop = 1, after = false }: { wait?: number; pace?: Pace; hop?: number; after?: boolean } = {}): void {
    if (!after) this.ways = [];
    this.ways.push({ from: { ...this.pose }, to: { x: 0, y: 0, turn: 0, lift: 0, ...to }, ticks: Math.max(1, ticks), wait, at: 0, pace, hop });
  }
  set(p: Pose): void {
    this.ways = [];
    [this.x, this.y, this.turn, this.lift] = [p.x, p.y, p.turn, p.lift];
  }
  get pose(): Pose {
    return { x: this.x, y: this.y, turn: this.turn, lift: this.lift };
  }
  /** One picture further. */
  tick(): void {
    const w = this.ways[0];
    if (!w) return;
    if (w.wait > 0) {
      w.wait--;
      return;
    }
    if (w.at === 0) w.from = this.pose;
    w.at++;
    const [t, last] = [w.at / w.ticks, w.at >= w.ticks];
    const k = PACES[w.pace](t);
    const shake = last ? 0 : 1;
    const jig = (by: number) => (this.rng() - 0.5) * by * shake;
    this.x = w.from.x + (w.to.x - w.from.x) * k + jig(2.6);
    this.y = w.from.y + (w.to.y - w.from.y) * k + jig(2.6);
    this.turn = w.from.turn + (w.to.turn - w.from.turn) * k + jig(0.035);
    this.lift = last ? w.to.lift : Math.max(w.to.lift, w.hop * Math.sin(Math.PI * clamp(t, 0, 1)));
    if (last) this.ways.shift();
  }
}

export interface Scrap {
  x: number;
  y: number;
  r: number;
  turn: number;
  fall: number;
  wait: number;
  /** Where it comes to lie; it goes on from there when `lie` pictures are over. */
  rest: number;
  lie: number;
}

/** Paper snow that somebody pours: falls picture by picture, lies in a heap, slides off again. */
export class Heap {
  list: Scrap[] = [];
  private readonly tops = new Map<number, number>();

  constructor(private readonly most: number, private readonly wide: number) {}

  /** `ground`: y of what lies under this x. */
  pour(s: Omit<Scrap, "rest" | "fall">, ground: number): void {
    if (this.list.length >= this.most) this.list.shift();
    const column = Math.round(s.x / this.wide);
    const top = this.tops.get(column) ?? 0;
    this.tops.set(column, Math.min(top + s.r * 0.9, this.wide * 3));
    this.list.push({ ...s, rest: ground - top - s.r * 0.35, fall: 3 });
  }
  tick(end: number): void {
    for (const s of this.list) {
      if (s.wait > 0) {
        s.wait--;
        continue;
      }
      if (s.y < s.rest) {
        s.fall += 5.5;
        s.y = Math.min(s.y + s.fall, s.rest);
        s.turn += s.y < s.rest ? 0.5 : 0;
        if (s.y >= s.rest) s.fall = 0;
      } else if (s.lie > 0) s.lie--;
      else {
        s.fall += 4;
        [s.y, s.rest, s.turn] = [s.y + s.fall, -1e4, s.turn + 0.35];
      }
    }
    this.list = this.list.filter((s) => s.y < end);
    if (!this.list.length) this.tops.clear();
  }
}
