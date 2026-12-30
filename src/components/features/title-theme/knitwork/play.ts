/** Pure: what happens to the knitting. No page in here: units and seconds. */
import { between, type Rng } from "../kit/rng";
import { deep, TITLE } from "./shape";
import { HIGH, orderFrom, pathOf, patternOf, rampOf, WIDE, type Piece, type Step } from "./stitches";
import { FOOT, type Stage } from "./stage";
import { LINK, pageY, spotAt, Thread, type Spot } from "./thread";

const TITLE_END = TITLE;

/** Yarn in one stitch, as far as it is shown. */
export const YARN = 3.2;
/** Stitches that hang open at the end when nobody pulls. */
export const LOOSE = 4;
/** The loose end is this long. */
const TAIL = 182;
/** Seconds until yarn that nobody touches lies still. */
const SETTLE = 2.3;
/** Seconds for which the pattern stays. */
export const PATTERN_FOR = 16;

export interface Pose {
  /** How far the letter is pressed together, and how fast it changes. */
  s: number;
  v: number;
  /** Seconds until a wave reaches it, and how strong. */
  wait: number;
  hit: number;
}
/** One thread and the stitches it has opened. */
export interface Run {
  thread: Thread;
  path: Step[];
  /** Opened so far, on the scale of `Step.when`, and the number of stitches that is. */
  done: number;
  count: number;
  /** Stitches the hand has asked for. */
  owed: number;
  rate: number;
  mode: "rest" | "pull" | "breath" | "knit";
  clock: number;
  least: number;
  loop: boolean;
}
export interface Ball {
  t: number;
  x: number;
  r: number;
  turn: number;
  flat: number;
  vflat: number;
  v: number;
  bumped: number;
  alpha: number;
}
export interface Fibre {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  spin: number;
  t: number;
  tint: number;
  size: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Play {
  /** First number of every piece in the lists over all stitches. */
  readonly from: number[] = [];
  readonly total: number;
  readonly open: Float32Array;
  readonly tint: Float32Array;
  /** How far each stitch is pressed in (below 0) or stands out. */
  readonly h: Float32Array;
  private readonly vh: Float32Array;
  private readonly by: Uint8Array;
  readonly poses: Pose[];
  /** Letters that changed since they were last drawn. */
  readonly dirty: boolean[];
  /** Letters whose wool is still moving. */
  private readonly busy: Float32Array;
  readonly runs: Run[] = [];
  readonly fibres: Fibre[] = [];
  ball: Ball | null = null;
  go = 0;
  /** Where a hand strokes the wool, and which way the hairs lean. */
  wind = { x: 0, y: -999, vx: 0, vy: 0 };
  patterned = false;
  private hold: Run | null = null;
  /** A letter that is pressed and not yet pulled. */
  private pinch: { k: number; x: number; y: number } | null = null;
  private last: { x: number; y: number } | null = null;
  private breath = { k: -1, t: 0 };
  private ballPath: Step[] = [];
  private closing: { of: number; when: number; tint: number }[] = [];
  private changing: { row: number; t: number } | null = null;

  constructor(readonly pieces: readonly Piece[], public room: Stage["room"], private readonly loose: number, private readonly rng: Rng) {
    let n = 0;
    for (const p of pieces) {
      this.from.push(n);
      n += p.count;
    }
    this.total = n;
    [this.open, this.tint, this.h, this.vh] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    this.by = new Uint8Array(n);
    pieces.forEach((p, k) => {
      for (let i = 0; i < p.count; i++) this.tint[this.from[k] + i] = rampOf(p.y[i]);
    });
    this.poses = pieces.map(() => ({ s: 0, v: 0, wait: -1, hit: 0 }));
    this.dirty = pieces.map(() => true);
    this.busy = new Float32Array(pieces.length);
    this.runs.push(this.tailRun());
  }

  // ---- the loose end -------------------------------------------------------------------------------------------------

  private tailRun(): Run {
    const path = pathOf(this.pieces, orderFrom(this.pieces.length - 1, this.pieces.length));
    const exit = this.exitOf(path, 0);
    const letter = this.pieces[this.pieces.length - 1].letter;
    // The end slides off the face of the last letter to its right, it does not hang through it.
    const push = (x: number, y: number) => (x > letter.right - 46 && x < letter.right + 6 ? 0.15 * clamp((deep(letter, x, y) + 6) / 9, 0, 1) : 0);
    const thread = new Thread(exit, this.room, push, 1.7);
    return { thread, path, done: 0, count: 0, owed: 0, rate: 0, mode: "rest", clock: 0, least: 0, loop: false };
  }
  /** The end is let out: it slides down and swings, and a few stitches open. */
  letGo(from?: number): void {
    const run = this.runs[0];
    const { thread } = run;
    if (thread.n) return;
    const n = Math.round(TAIL / LINK);
    // After the ball the yarn hangs to where it was used up, the end of it curled up there.
    const span = from === undefined ? 0 : Math.ceil(Math.hypot(from - thread.exit.x, thread.exit.h - 2) / (LINK * 0.96));
    for (let i = 0; i < n; i++) {
      const back = n - 1 - i;
      if (from !== undefined) {
        const t = Math.min(1, back / span);
        const curl = Math.max(0, back - span) * 0.5;
        const r = 7 - Math.max(0, back - span) * 0.12;
        const at = { x: thread.exit.x + (from - thread.exit.x) * t + Math.sin(curl) * r, h: thread.exit.h + (1.6 - thread.exit.h) * t, d: 4 + (curl ? (1 - Math.cos(curl)) * r * 0.8 : 0) };
        thread.put(i, at);
        thread.tint[i] = this.tint[this.id(run.path[0])];
        continue;
      }
      const at = { x: thread.exit.x + 3 + Math.min(back, 12) * 1.1 + Math.cos(i * 0.72) * 4.2, h: thread.exit.h + 2.5 + Math.sin(i * 0.72) * 4, d: 4 + back * 0.05 };
      thread.put(i, at, 34 + back * 0.6, 18, 8);
      thread.tint[i] = run.path.length ? this.tint[this.id(run.path[0])] : 0;
    }
    thread.n = n;
    thread.short = LINK;
    run.least = LOOSE;
    run.owed = LOOSE;
    run.mode = "breath";
    run.clock = -0.55;
  }
  /** The end as it lies when all has come to rest, at once. */
  settle(): void {
    this.letGo();
    for (let i = 0; i < 420; i++) this.step(1 / 60);
  }

  private id(s: Step): number {
    return this.from[s.piece] + s.at;
  }
  private exitOf(path: readonly Step[], count: number): Spot {
    const at = (n: number) => {
      const s = path[clamp(n, 0, path.length - 1)];
      const p = this.pieces[s.piece];
      return [p.x[s.at], p.y[s.at] + 1.2, s.piece] as const;
    };
    const [x, y] = at(count);
    return { x, h: FOOT + 1.5 - y, d: 3 };
  }

  // ---- opening and closing --------------------------------------------------------------------------------------------

  get opened(): number {
    return this.runs.reduce((a, r) => a + r.count, 0);
  }
  private mark(i: number, on: boolean): void {
    this.by[i] = Math.max(0, this.by[i] + (on ? 1 : -1));
  }
  /** Moves the front of a run to `done`; every stitch it passes opens or closes. */
  private travel(run: Run, done: number): void {
    const { path, thread } = run;
    run.done = clamp(done, 0, path[path.length - 1].when + 1);
    // However fast somebody pulls: never more than half of the word.
    while (run.count < path.length && path[run.count].when < run.done && this.opened < Math.floor(this.total / 2)) {
      const s = path[run.count];
      const i = this.id(s);
      this.mark(i, true);
      this.kick(s.piece, s.at, 0.5);
      run.count++;
      thread.exit = this.exitOf(path, run.count);
      thread.feed(YARN, this.tint[i]);
    }
    while (run.count > 0 && path[run.count - 1].when >= run.done) {
      run.count--;
      const s = path[run.count];
      const i = this.id(s);
      this.mark(i, false);
      if (this.by[i] === 0) this.tint[i] = this.wants(s.piece, s.at);
      this.kick(s.piece, s.at, -0.6);
      thread.exit = this.exitOf(path, run.count);
      thread.reel(YARN);
    }
  }
  /** The colour a stitch is knitted in now. */
  private wants(k: number, at: number): number {
    const p = this.pieces[k];
    return this.patterned ? this.patternAt(k, at) : rampOf(p.y[at]);
  }
  private patternAt(k: number, at: number): number {
    const p = this.pieces[k];
    return patternOf(Math.round(p.y[at] / HIGH), Math.round(p.x[at] / WIDE));
  }
  private kick(k: number, at: number, v: number): void {
    this.busy[k] = 0.5;
    const p = this.pieces[k];
    for (let q = 0; q < 4; q++) {
      const j = p.links[at * 4 + q];
      if (j >= 0) this.vh[this.from[k] + j] += v * 9;
    }
  }

  // ---- hands ----------------------------------------------------------------------------------------------------------

  letterAt(x: number, y: number, slack = 1.5): number {
    let [best, far] = [-1, -slack];
    this.pieces.forEach((p, k) => {
      const l = p.letter;
      if (x < l.left - 3 || x > l.right + 3 || y < l.top - 3 || y > l.bottom + 3) return;
      const d = deep(l, x, y);
      if (d > far) [best, far] = [k, d];
    });
    return best;
  }
  /** Which letter a hand means: also when it lands in the hole of an O. */
  private meant(x: number, y: number): number {
    const k = this.letterAt(x, y, 7);
    if (k >= 0) return k;
    let [best, far] = [-1, 1e9];
    this.pieces.forEach(({ letter: l }, j) => {
      const off = Math.abs(x - (l.left + l.right) / 2);
      if (x > l.left && x < l.right && y > l.top && y < l.bottom && off < far) [best, far] = [j, off];
    });
    return best;
  }
  /** The run whose yarn is close enough to be meant. `grip`: how near is near, in units. */
  private runAt(x: number, y: number, grip: number): Run | null {
    let [best, far] = [null as Run | null, grip];
    for (const r of this.runs) {
      if (r.thread.n < 2) continue;
      const n = r.thread.near(x, y);
      const d = Math.min(n.yarn + grip * 0.35, r.loop ? Infinity : n.end);
      if (d < far) [best, far] = [r, d];
    }
    return best;
  }
  grabs(x: number, y: number, grip: number): boolean {
    return !this.ball && (this.meant(x, y) >= 0 || this.runAt(x, y, grip) !== null);
  }
  press(x: number, y: number, grip: number): boolean {
    if (this.ball) return false;
    const run = this.runAt(x, y, grip);
    this.last = { x, y };
    if (run) this.take(run);
    else {
      const k = this.meant(x, y);
      if (k < 0) return false;
      // Only a hand that moves pulls a loop; one that stays is a click.
      this.pinch = { k, x, y };
    }
    return true;
  }
  private take(run: Run): void {
    this.hold = run;
    this.pinch = null;
    run.mode = "pull";
    run.owed = 0;
    run.rate = 0;
    run.thread.slip = false;
    run.thread.wake();
    run.thread.held = run.loop ? Math.floor(run.thread.n / 2) : 0;
  }
  private pullLoop(k: number, x: number, y: number): Run | null {
    if (this.runs.length >= 3) return this.runs[1];
    const p = this.pieces[k];
    let [at, far] = [-1, Infinity];
    for (let i = 0; i < p.count; i++) {
      if (this.by[this.from[k] + i]) continue;
      const d = Math.hypot(p.x[i] - x, (p.y[i] + p.fy[i]) / 2 - y);
      if (d < far) [at, far] = [i, d];
    }
    if (at < 0 || far > 14) return null;
    const path = pathOf(this.pieces, orderFrom(k, this.pieces.length), { row: p.row[at], at });
    const exit = this.exitOf(path, 0);
    const thread = new Thread(exit, this.room, null, between(this.rng, 0, 6));
    thread.root = { ...exit, x: exit.x + 1 };
    const run: Run = { thread, path, done: 0, count: 0, owed: 0, rate: 0, mode: "pull", clock: 0, least: 0, loop: true };
    this.runs.push(run);
    this.travel(run, 3);
    return run;
  }
  drag(x: number, y: number): void {
    const { pinch } = this;
    if (pinch && Math.hypot(x - pinch.x, y - pinch.y) > 3.5) this.take(this.pullLoop(pinch.k, pinch.x, pinch.y) ?? this.runs[0]);
    const { hold: run, last } = this;
    if (!run || !last) return;
    const { thread } = run;
    const spot = spotAt(clamp(x, this.room.left, this.room.right), y, this.room.deep);
    const fresh = !thread.hand;
    thread.hand = spot;
    // The row opens as fast as the hand goes, most of all away from the wool.
    const [mx, my] = [x - last.x, y - last.y];
    const [ox, oy] = [x - thread.exit.x, y - pageY(thread.exit.h, thread.exit.d)];
    const away = (mx * ox + my * oy) / (Math.hypot(ox, oy) || 1);
    run.owed = Math.min(run.owed + (Math.max(0, away) + Math.hypot(mx, my) * 0.3) / 1.15 * this.loose, 52);
    if (fresh) thread.wake();
    this.last = { x, y };
  }
  release(): boolean {
    const run = this.hold;
    this.hold = this.last = this.pinch = null;
    if (!run) return false;
    run.thread.hand = null;
    run.thread.wake();
    run.owed = Math.min(run.owed, 10);
    run.mode = "breath";
    run.clock = 0;
    const real = run.count - run.least > 24;
    if (!real) return true;
    this.go++;
    // The third go: the tug that opens all of it.
    if (this.go % 3 === 0) this.roll();
    return true;
  }
  get held(): boolean {
    return this.hold !== null;
  }
  stroke(x: number, y: number, vx: number, vy: number): boolean {
    const k = this.letterAt(x, y, 7);
    this.wind = { x, y, vx: clamp(vx / 160, -1, 1), vy: clamp(vy / 160, -1, 1) };
    if (k < 0) return false;
    this.busy[k] = Math.max(this.busy[k], 0.7);
    return true;
  }
  /** A click. The first presses the letter like a cushion, the second sends the push through its neighbours, the third pulls all of it out. */
  poke(x: number, y: number, grip: number): boolean {
    if (this.ball) return true;
    const near = this.runAt(x, y, grip * 0.8);
    const k = this.meant(x, y);
    if (k < 0 && !near) return false;
    if (k < 0 && near) {
      near.owed += 26;
      near.mode = "breath";
      near.clock = -0.25;
      near.thread.wake();
      this.go++;
      if (this.go % 3 === 0) this.roll();
      return true;
    }
    this.go++;
    if (this.go % 3 === 0) {
      this.squeeze(k, x, y, 0.5);
      this.roll();
      return true;
    }
    const second = this.go % 3 === 2;
    this.squeeze(k, x, y, second ? 1.25 : 0.95);
    if (second) {
      this.poses.forEach((p, j) => {
        if (j === k) return;
        p.wait = 0.055 * Math.abs(j - k) + 0.03;
        p.hit = 0.8 * 0.8 ** Math.abs(j - k) + 0.12;
      });
      for (let i = 0; i < 12; i++) {
        this.fibres.push({ x: x + between(this.rng, -9, 9), y: y - between(this.rng, 0, 12), vx: between(this.rng, -26, 26), vy: between(this.rng, -46, -14), a: between(this.rng, 0, 6.3), spin: between(this.rng, -2.5, 2.5), t: between(this.rng, 0, 0.25), tint: rampOf(y), size: between(this.rng, 0.4, 0.8) });
      }
    }
    return true;
  }
  private squeeze(k: number, x: number, y: number, hard: number): void {
    this.poses[k].v -= 5.4 * hard;
    this.busy[k] = 1.4;
    const p = this.pieces[k];
    for (let i = 0; i < p.count; i++) {
      const d2 = (p.x[i] - x) ** 2 + (p.y[i] + 1.7 - y) ** 2;
      this.vh[this.from[k] + i] -= 105 * hard * Math.exp(-d2 / 240);
    }
  }

  // ---- by itself ------------------------------------------------------------------------------------------------------

  /** A small thing: the end slips a little further, or a letter breathes. */
  stir(): void {
    if (this.lively) return;
    if (this.rng() < 0.35 && this.runs[0].thread.n) {
      const run = this.runs[0];
      run.owed = 3;
      run.mode = "breath";
      run.clock = -0.5;
      run.thread.wake();
    } else this.breath = { k: Math.floor(this.rng() * this.pieces.length), t: 0.0001 };
  }

  // ---- the third go ---------------------------------------------------------------------------------------------------

  /** Out it all comes, into one ball; the ball rolls to the edge and back, and behind it the title is knitted anew. */
  private roll(): void {
    if (this.ball) return;
    for (const r of this.runs.splice(1)) this.absorb(r);
    const run = this.runs[0];
    run.mode = "rest";
    run.owed = 0;
    this.ballPath = run.path;
    this.ball = { t: 0, x: TITLE_END + 16, r: 5, turn: 0, flat: 0, vflat: 0, v: 0, bumped: 0, alpha: 0 };
    this.closing = [];
    this.changing = null;
  }
  /** A pulled loop that the ball has taken: what it opened is opened by the ball now. */
  private absorb(r: Run): void {
    for (let i = 0; i < r.count; i++) {
      const id = this.id(r.path[i]);
      this.mark(id, false);
      this.taken.add(id);
    }
  }
  private readonly taken = new Set<number>();
  /** Radius when all the wool is on it. */
  static readonly FULL = 23;
  private rollOn(dt: number): void {
    const b = this.ball;
    if (!b) return;
    const [out, back] = [1.02, 1.45];
    const edge = this.room.left + Play.FULL + 1;
    const [right, run] = [TITLE_END + 16, this.runs[0]];
    const before = b.x;
    b.t += dt;
    b.alpha = clamp(b.t / 0.08, 0, 1);
    const all = this.ballPath.length;
    if (b.t < out + 0.16) {
      // There: the front of the undone wool runs ahead of it, right to left.
      const t = clamp(b.t / out, 0, 1);
      const ahead = clamp(t * 1.12, 0, 1);
      const upTo = Math.round(all * (0.25 * ahead + 0.75 * ahead * ahead * (1.6 - 0.6 * ahead)));
      while (run.count < upTo) {
        const s = this.ballPath[run.count++];
        this.mark(this.id(s), true);
        this.busy[s.piece] = 0.4;
        run.done = s.when + 0.5;
      }
      const go = clamp(b.t / (out + 0.16), 0, 1);
      b.x = right + (edge - right) * (0.35 * go + 0.65 * go * go);
      b.r = 5 + (Play.FULL - 5) * Math.sqrt(run.count / all);
      if (go >= 1 || b.x <= edge + 0.01) this.bump(b);
    } else {
      if (!b.bumped) this.bump(b);
      const t = clamp((b.t - out - 0.24) / back, 0, 1);
      const go = 0.72 * t + 0.28 * ease(t);
      b.x = edge + (right - edge) * go;
      for (const c of this.closing) {
        if (c.when > b.t || !this.by[c.of]) continue;
        this.by[c.of] = 0;
        this.tint[c.of] = c.tint;
        run.count--;
        const k = this.pieceOf(c.of);
        this.kick(k, c.of - this.from[k], -0.7);
      }
      b.r = 5 + (Play.FULL - 5) * Math.sqrt(Math.max(0, run.count) / all);
      if (t >= 1 && b.t > this.lastClose + 0.1) {
        this.home();
        return;
      }
    }
    // Rolling without slipping; the bump presses it flat for a moment.
    b.v = (b.x - before) / Math.max(dt, 1e-3);
    b.turn += (b.x - before) / b.r;
    const pull = -520 * b.flat - 17 * b.vflat;
    b.vflat += pull * dt;
    b.flat = clamp(b.flat + b.vflat * dt, -0.12, 0.24);
    this.string(run.thread, b);
  }
  private lastClose = 0;
  private bump(b: Ball): void {
    if (b.bumped) return;
    b.bumped = b.t;
    b.vflat = 5.2;
    this.patterned = true;
    const back = 1.45;
    const width = TITLE_END + 16 - this.room.left - Play.FULL - 1;
    // Each letter is worked from its foot up in the time in which the ball passes.
    this.pieces.forEach((p, k) => {
      const start = b.t + 0.1 + ((p.letter.left - 12 - this.room.left - Play.FULL) / width) * back;
      const span = 0.24 + 0.0011 * p.count;
      const order = Array.from({ length: p.count }, (_, i) => i).sort((a, c) => p.row[c] - p.row[a] || (p.row[a] % 2 ? a - c : c - a));
      order.forEach((at, n) => this.closing.push({ of: this.from[k] + at, when: Math.max(b.t + 0.06, start) + (span * n) / p.count, tint: this.patternAt(k, at) }));
    });
    this.closing.sort((a, c) => a.when - c.when);
    this.lastClose = this.closing[this.closing.length - 1].when;
  }
  private pieceOf(i: number): number {
    let k = this.from.length - 1;
    while (this.from[k] > i) k--;
    return k;
  }
  /** The bit of yarn between the ball and the stitch it comes from or goes into. */
  private string(th: Thread, b: Ball): void {
    const run = this.runs[0];
    const front = b.bumped ? this.closing.find((c) => this.by[c.of]) : null;
    let to: { x: number; y: number };
    if (front) {
      const k = this.pieceOf(front.of);
      const p = this.pieces[k];
      to = { x: p.x[front.of - this.from[k]], y: p.y[front.of - this.from[k]] };
    } else {
      // All closed: the last of it hangs from where the loose end will be.
      const s = b.bumped ? run.path[0] : this.ballPath[clamp(run.count, 0, this.ballPath.length - 1)];
      to = { x: this.pieces[s.piece].x[s.at], y: this.pieces[s.piece].y[s.at] };
    }
    const tint = front ? front.tint : b.bumped ? this.tint[this.id(run.path[0])] : clamp(to.y / 97, 0, 1);
    const n = 13;
    th.n = n;
    th.short = LINK;
    const top = { x: b.x, y: FOOT + 4 - b.r * 1.9 };
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const y = top.y + (to.y - top.y) * t + Math.sin(t * Math.PI) * 5;
      th.put(i, { x: top.x + (to.x - top.x) * t, h: FOOT + 2 - y, d: 4 });
      th.tint[i] = tint;
    }
  }
  private home(): void {
    const from = this.ball?.x;
    this.ball = null;
    this.closing = [];
    this.by.fill(0);
    this.taken.clear();
    const run = this.runs[0];
    Object.assign(run, { done: 0, count: 0, owed: 0, rate: 0, mode: "rest", least: 0 });
    run.thread.n = 0;
    run.thread.exit = this.exitOf(run.path, 0);
    this.letGo(from);
  }

  // ---- time -----------------------------------------------------------------------------------------------------------

  get lively(): boolean {
    return (
      this.ball !== null || this.hold !== null || this.fibres.length > 0 || this.breath.t > 0 || this.changing !== null ||
      this.busy.some((b) => b > 0) || this.poses.some((p) => p.wait >= 0) || this.runs.some((r) => r.mode !== "rest" || (r.thread.n > 1 && r.clock < SETTLE))
    );
  }
  /** The pattern goes again, row after row. */
  plain(): void {
    if (!this.patterned || this.ball || this.hold) return;
    this.patterned = false;
    this.changing = { row: 0, t: 0 };
  }

  private runOn(run: Run, dt: number): void {
    const { thread } = run;
    run.clock += dt;
    const most = Math.floor(this.total / 2);
    if (run.mode === "pull" || run.mode === "breath") {
      const want = Math.min(260, run.owed * 9);
      run.rate += (want - run.rate) * Math.min(1, dt * 16);
      const step = Math.min(run.owed, run.rate * dt);
      if (step > 0 && this.opened < most) {
        run.owed -= step;
        this.travel(run, run.done + step);
      } else if (this.opened >= most) run.owed = 0;
      if (run.owed < 0.05) run.owed = 0;
      if (run.loop) run.thread.held = Math.floor(thread.n / 2);
    }
    if (run.mode === "breath" && run.clock > 0.42 && run.owed < 0.5) {
      const over = run.count - run.least;
      run.mode = over > 0 ? "knit" : "rest";
      run.clock = 0;
      run.rate = Math.max(70, over / 1.25);
    }
    if (run.mode === "knit") {
      thread.slip = true;
      const end = run.least ? run.path[run.least - 1].when + 0.5 : 0;
      const left = run.done - end;
      this.travel(run, Math.max(end, run.done - run.rate * 1.08 * dt * Math.min(1, 0.35 + run.clock * 4)));
      if (left <= 0.01) {
        run.mode = "rest";
        run.clock = 0;
        thread.slip = false;
      }
    }
    if (run.mode === "rest" && run.clock >= SETTLE) return;
    thread.still = run.mode === "rest" ? ease(clamp((run.clock - 0.7) / (SETTLE - 1), 0, 1)) : 0;
    thread.step(dt);
  }

  step(dt: number): void {
    if (this.ball) this.rollOn(dt);
    else {
      for (const r of this.runs) this.runOn(r, dt);
      for (let i = this.runs.length - 1; i > 0; i--) if (this.runs[i].mode === "rest" && this.runs[i].count === 0 && this.hold !== this.runs[i]) this.runs.splice(i, 1);
    }
    this.recolour(dt);
    this.poses.forEach((p, k) => {
      if (p.wait < 0) return;
      p.wait -= dt;
      if (p.wait < 0) {
        p.v -= 4.2 * p.hit;
        this.busy[k] = 1.2;
      }
    });
    if (this.breath.t > 0) {
      this.breath.t += dt;
      if (this.breath.t > 1.9) this.breath = { k: -1, t: 0 };
    }
    for (let k = 0; k < this.pieces.length; k++) this.wool(k, dt);
    for (const f of this.fibres) {
      f.t += dt;
      f.vx *= 1 - dt * 2.4;
      f.vy += (9 - f.vy) * dt * 2.2;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.spin * dt;
    }
    for (let i = this.fibres.length - 1; i >= 0; i--) if (this.fibres[i].t > 1.6) this.fibres.splice(i, 1);
  }
  /** Row after row takes its old colour back. */
  private recolour(dt: number): void {
    const c = this.changing;
    if (!c) return;
    c.t += dt;
    const row = Math.floor(c.t / 0.03);
    while (c.row <= row) {
      let any = false;
      this.pieces.forEach((p, k) => {
        const r = p.rows - 1 - c.row;
        if (r < 0) return;
        any = true;
        for (let i = p.starts[r]; i < p.starts[r + 1]; i++) {
          this.tint[this.from[k] + i] = rampOf(p.y[i]);
          this.vh[this.from[k] + i] += 9;
        }
        this.busy[k] = 0.5;
      });
      c.row++;
      if (!any) {
        this.changing = null;
        return;
      }
    }
  }
  /** One letter's wool: every stitch a small spring tied to its neighbours. */
  private wool(k: number, dt: number): void {
    const breathing = this.breath.k === k && this.breath.t > 0;
    if (this.busy[k] <= 0 && !breathing) return;
    this.busy[k] -= dt;
    this.dirty[k] = true;
    const p = this.pieces[k];
    const [o, { h, vh, open, by }] = [this.from[k], this];
    const [wx, wy] = [this.wind.x, this.wind.y];
    const lift = breathing ? Math.sin((this.breath.t / 1.9) * Math.PI) ** 2 : 0;
    // The springs are stable up to 50 ms; one step a frame keeps them soft.
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    const t = dt / steps;
    let most = 0;
    for (let q = 0; q < steps; q++) {
      for (let i = 0; i < p.count; i++) {
        let sum = 0;
        let n = 0;
        for (let j = 0; j < 4; j++) {
          const l = p.links[i * 4 + j];
          if (l < 0 || by[o + l]) continue;
          sum += h[o + l];
          n++;
        }
        const d2 = (p.x[i] - wx) ** 2 + (p.y[i] + 1.7 - wy) ** 2;
        const want = lift * 1.1 - (d2 < 900 ? 5 * Math.exp(-d2 / 130) : 0);
        const a = (want - h[o + i]) * 210 + (n ? (sum / n - h[o + i]) * 420 : 0) - vh[o + i] * 15;
        vh[o + i] += a * t;
        most = Math.max(most, Math.abs(a) * 0.0012);
      }
      for (let i = 0; i < p.count; i++) h[o + i] = clamp(h[o + i] + vh[o + i] * t, -7, 5);
      const pose = this.poses[k];
      pose.v += (-230 * (pose.s - lift * 0.03) - 9.5 * pose.v) * t;
      pose.s = clamp(pose.s + pose.v * t, -0.27, 0.14);
    }
    for (let i = 0; i < p.count; i++) {
      const to = by[o + i] ? 1 : 0;
      const step = dt / (to ? 0.12 : 0.1);
      open[o + i] = to ? Math.min(1, open[o + i] + step) : Math.max(0, open[o + i] - step);
      most = Math.max(most, Math.abs(vh[o + i]) * 0.03, Math.abs(open[o + i] - to));
    }
    most = Math.max(most, Math.abs(this.poses[k].v) * 4, Math.abs(this.poses[k].s) * 9);
    // Wool that lies still is not drawn again, however short ago it was touched.
    if (most > 0.04) this.busy[k] = Math.max(this.busy[k], 0.1);
    else if (!breathing) this.busy[k] = 0;
  }
  /** The hand has left the wool. */
  leave(): void {
    this.wind.y = -999;
    this.wind.vx = this.wind.vy = 0;
  }
}
