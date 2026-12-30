/** The play, no GL and no DOM: seams that a hand chalks and the needle sews, the thread, the cloth that swings, the shots it stops. */
import { createRope, ropeSpeed, stepRope, stepSpring, type Point, type Rect, type RopeNode, type Rng } from "../kit";
import { Needle } from "./needle";
import { Ripple } from "./ripple";
import { emptyPicture, LINE, MOST, PULL, STRAND, type Picture, type Rod } from "./scene";
import { holeOf, measureFor, newSeam, Path, stitchesIn, type Going, type Measure, type Seam } from "./seam";
import { shotAt, shotDone, slugOf, stepShot, type Shot } from "./shots";
import { beyond, type Stage } from "./stage";

/** Size of a cell of the moving cloth. */
const cellOf = (s: Stage) => 14 * Math.max(1, s.u);
/** Longest line a hand may draw, and most seams that stay. */
const LONGEST = 1300;
const SEAMS = 3;
/** Seconds that a seam over the title or the text stays. */
const OVER_TEXT = 0.75;
/** Seconds in which it chalks its own line. */
const OWN = 0.62;

interface Tail {
  rope: RopeNode[];
  /** Where it would lie if nothing pulled at it. */
  lie: Point[];
  segment: number;
  goal: number;
  there: number;
  /** The seam it hangs on; null = cut off. */
  seam: Seam | null;
  /** Between which places `lie` was reckoned. */
  key: number;
  /** It lies still. */
  sleeps: boolean;
}

export class Play {
  readonly ripple: Ripple;
  readonly needle: Needle;
  readonly picture: Picture;
  readonly seams: Seam[] = [];
  readonly shots: Shot[] = [];
  /** Which click comes next: tight, open, shot. */
  go = 0;
  private readonly m: Measure;
  private fixed = 0;
  private readonly over = new WeakMap<Seam, { of: number; on: boolean }>();
  private readonly pins: Rod[];
  private tails: Tail[] = [];
  private drawn: Seam | null = null;
  private piece = { x: 0, y: 0, angle: 2.2, size: 0, there: 0, high: 0, held: false };
  private hand: { x: number; y: number; for: number } | null = null;
  private wind: { x: number; y: number; for: number; depth: number } | null = null;
  private tight: { seam: Seam; t: number } | null = null;
  private rip: { seam: Seam; wait: number } | null = null;
  private slow = 0;
  private own: { path: Path; t: number } | null = null;
  /** A mere click shows no chalk. */
  private shy = true;
  private next: Seam[] = [];
  private changed = true;
  private flat = false;
  private spun = true;

  constructor(readonly s: Stage, private readonly rng: Rng) {
    this.m = measureFor(s.u);
    this.ripple = new Ripple(s.sheet.left, s.sheet.top, cellOf(s), Math.ceil(s.sheet.width / cellOf(s)), Math.ceil(s.sheet.height / cellOf(s)));
    this.needle = new Needle(s, this.m);
    this.picture = emptyPicture(this.ripple.w, this.ripple.h);
    this.picture.wave = { data: this.ripple.z, w: this.ripple.w, h: this.ripple.h, cell: this.ripple.cell, fresh: true };
    this.baste();
    this.pins = this.pinned();
  }

  // ---- what is always there ----
  private strand(a: Point, b: Point, radius: number, white: boolean, stitch: boolean, run: number, up0: number, up1: number, there: number): void {
    const { strands: l, strandCount } = this.picture;
    if (strandCount >= MOST.strands) return;
    let o = strandCount * STRAND;
    this.picture.strandCount++;
    l[o++] = a.x;
    l[o++] = a.y;
    l[o++] = b.x;
    l[o++] = b.y;
    l[o++] = radius;
    l[o++] = white ? 1 : 0;
    l[o++] = stitch ? 1 : 0;
    l[o++] = run;
    l[o++] = up0;
    l[o++] = up1;
    l[o] = there;
  }
  private pull(x: number, y: number, tx: number, ty: number, long: number, deep: number, close: number, wide: number): void {
    const { pulls: l, pullCount } = this.picture;
    if (pullCount >= MOST.pulls) return;
    let o = pullCount * PULL;
    this.picture.pullCount++;
    l[o++] = x;
    l[o++] = y;
    l[o++] = tx;
    l[o++] = ty;
    l[o++] = long;
    l[o++] = deep;
    l[o++] = close;
    l[o] = wide;
  }
  private line(a: Point, b: Point, radius: number, there: number): void {
    const { lines: l, lineCount } = this.picture;
    if (lineCount >= MOST.lines) return;
    let o = lineCount * LINE;
    this.picture.lineCount++;
    l[o++] = a.x;
    l[o++] = a.y;
    l[o++] = b.x;
    l[o++] = b.y;
    l[o++] = radius;
    l[o] = there;
  }
  /** Long white stitches that hold the lapel until it is pressed. */
  private baste(): void {
    const { s, rng } = this;
    const line: Point[] = [];
    if (s.side) for (const p of s.lapel.slice(4, -1)) line.push({ x: p.x + 21 * s.u, y: p.y + (line.length ? 0 : 20 * s.u) });
    else for (let x = -10; x <= s.width + 40; x += 40) line.push({ x, y: s.end[0] + s.end[1] * x + 13 });
    const path = Path.of(line);
    const [long, gap] = s.side ? [25 * s.u, 15 * s.u] : [19, 12];
    if (!s.side) return;
    for (let d = 4; d + long < path.length; d += long + gap) {
      const [a, b] = [path.at(d + rng() * 3), path.at(d + long + rng() * 4)];
      const w = () => (rng() - 0.5) * 2.6 * s.u;
      const [p, q] = [{ x: a.x + w(), y: a.y }, { x: b.x + w(), y: b.y }];
      const mid = { x: (p.x + q.x) / 2 + w() * 0.5, y: (p.y + q.y) / 2 };
      this.strand(p, mid, 1.15 * s.u, true, false, d, 0.4, 2.2, 1);
      this.strand(mid, q, 1.15 * s.u, true, false, d + long / 2, 2.2, 0.4, 1);
    }
    this.fixed = this.picture.strandCount;
  }
  private pinned(): Rod[] {
    const { s } = this;
    const l = 64 * s.u;
    const pin = (x: number, y: number, a: number): Rod => ({ ax: x, ay: y, bx: x + Math.cos(a) * l, by: y + Math.sin(a) * l, radius: 1.1 * Math.max(s.u, 0.8), pin: true, there: 1, over: l * 0.42, step: l * 4, from: 0, through: true, inFrom: l * 0.42, inTo: l * 0.78, lift: 0 });
    if (!s.gorge) return [];
    const [n, g] = s.gorge;
    return [pin(n.x + (g.x - n.x) * 0.42 - 4, n.y + (g.y - n.y) * 0.42 - 24 * s.u, 1.25), pin(s.lapel[8].x - 24 * s.u, s.lapel[8].y + 14 * s.u, -0.2)];
  }

  // ---- places ----
  on(x: number, y: number): boolean {
    return x > -40 && y > this.s.sheet.top && beyond(this.s, x, y) < -4;
  }
  private overText(seam: Seam): boolean {
    if (seam.own) return false;
    const { points } = seam.path;
    const known = this.over.get(seam);
    if (known?.of === points.length) return known.on;
    const hit = (r: Rect, p: Point) => p.x > r.left - 6 && p.x < r.left + r.width + 6 && p.y > r.top - 5 && p.y < r.top + r.height + 5;
    const on = points.some((p) => hit(this.s.logo, p) || this.s.rows.some((r) => hit(r, p)));
    this.over.set(seam, { of: points.length, on });
    return on;
  }
  /** The line it chalks by itself: a soft double curve in the bare cloth. */
  private ownLine(): Path {
    const { free, side, logo, width } = this.s;
    const at = (a: Point, b: Point, c: Point, d: Point) =>
      Path.of(
        Array.from({ length: 41 }, (_, i) => {
          const t = i / 40;
          const k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
          return { x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x, y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y };
        })
      );
    if (side) {
      const q = (x: number, y: number) => ({ x: free.left + free.width * x, y: free.top + free.height * y });
      return at(q(0.02, 0.5), q(0.32, 1.12), q(0.58, 0.02), q(0.97, 0.52));
    }
    // Along the end of the cloth, as a hem is sewn.
    const y = (x: number) => this.s.end[0] + this.s.end[1] * x + Math.min(17, Math.max(9, (logo.top - this.s.end[0]) * 0.5));
    const [from, to] = [Math.max(18, logo.left - 6), Math.min(width - 60, logo.left + logo.width - 14)];
    const third = (to - from) / 3;
    return at({ x: from, y: y(from) }, { x: from + third, y: y(from + third) }, { x: to - third, y: y(to - third) }, { x: to, y: y(to) });
  }

  // ---- what happens ----
  /** Chalks and sews its own line, with the hand that holds the chalk. */
  begin(): void {
    this.own = { path: this.ownLine(), t: 0 };
    const p = this.own.path.at(0);
    this.press(p.x, p.y);
    if (this.drawn) this.drawn.own = true;
  }
  /** Its own hand gives way at once when somebody takes the chalk. */
  private stepOwn(dt: number): void {
    const { own } = this;
    if (!own) return;
    own.t = Math.min(1, own.t + dt / OWN);
    const p = own.path.at(own.path.length * own.t * own.t * (3 - 2 * own.t));
    this.drag(p.x, p.y, 0, 0);
    if (own.t < 1) return;
    this.own = null;
    this.release();
  }
  /** As it stands when nothing may move. */
  settle(): void {
    const seam = newSeam(this.ownLine());
    Object.assign(seam, { whole: true, sewn: 1e6, chalk: 0.3, age: 9, own: true });
    this.seams.push(seam);
    this.tie(seam);
    for (let k = 0; k < 240; k++) this.stepTails(1 / 60);
    this.changed = true;
    this.fill();
  }
  private add(seam: Seam): void {
    this.seams.push(seam);
    for (const old of this.seams.slice(0, -SEAMS)) old.leaving = true;
    if (this.needle.seam && this.needle.seam !== seam) this.next.push(seam);
    else this.sew(seam);
    this.changed = true;
  }
  private sew(seam: Seam): void {
    this.tails.forEach((t) => (t.seam = null));
    this.needle.sew(seam);
  }
  /** The thread from the last stitch to the needle. */
  private tie(seam: Seam, there = 1): void {
    const n = 46;
    const tail: Tail = { rope: createRope(0, 0, 0, 0, n), lie: [], segment: 1, goal: 1, there, seam, key: 0, sleeps: false };
    this.lay(tail, seam);
    tail.rope.forEach((q, i) => Object.assign(q, { x: tail.lie[i].x, y: tail.lie[i].y, px: tail.lie[i].x, py: tail.lie[i].y }));
    this.tails.push(tail);
  }
  /** The easy curve in which it lies on the wool: on from the last stitch, round, and up into the eye. */
  private lay(tail: Tail, seam: Seam): void {
    const { s, needle } = this;
    const from = this.lastPoint(seam);
    const eye = needle.eye;
    const key = from.x * 7.13 + from.y * 3.77 + eye.x * 1.91 + eye.y * 5.03 + needle.pose.angle * 11.7;
    if (Math.abs(key - tail.key) < 1e-3) return;
    tail.key = key;
    tail.sleeps = false;
    const far = Math.hypot(eye.x - from.x, eye.y - from.y);
    const [a, b] = [26 * s.u + far * 0.34, 30 * s.u + far * 0.3];
    const round1 = s.side && far < 190 * s.u ? 19 * s.u : 0;
    const [ex, ey] = [(eye.x - from.x) / (far || 1), (eye.y - from.y) / (far || 1)];
    const turn = from.tx * ey - from.ty * ex > 0 ? 1 : -1;
    const [c, d] = [{ x: from.x + from.tx * a, y: from.y + from.ty * a }, { x: eye.x - Math.cos(needle.pose.angle) * b, y: eye.y - Math.sin(needle.pose.angle) * b }];
    const n = tail.rope.length - 1;
    const line = Array.from({ length: 161 }, (_, i): Point => {
      const t = i / 160;
      const k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      // One lazy loop on the way.
      const l = Math.max(0, Math.min(1, (t - 0.16) / 0.62));
      const o = 2 * Math.PI * l * l * (3 - 2 * l);
      const [p, q] = [Math.sin(o) * round1, (1 - Math.cos(o)) * round1 * turn];
      return { x: k[0] * from.x + k[1] * c.x + k[2] * d.x + k[3] * eye.x + ex * p + ey * q, y: k[0] * from.y + k[1] * c.y + k[2] * d.y + k[3] * eye.y + ey * p - ex * q };
    });
    const far1 = [0];
    for (let i = 1; i < line.length; i++) far1.push(far1[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
    tail.segment = tail.goal = far1[160] / n;
    let j = 0;
    tail.lie = tail.rope.map((_, i) => {
      while (j < 159 && far1[j + 1] < i * tail.segment) j++;
      const f = Math.min(1, (i * tail.segment - far1[j]) / (far1[j + 1] - far1[j] || 1));
      return { x: line[j].x + (line[j + 1].x - line[j].x) * f, y: line[j].y + (line[j + 1].y - line[j].y) * f };
    });
  }
  private lastPoint(seam: Seam): Going {
    const n = stitchesIn(this.m, seam.path.length);
    const k = Math.min(n - 1, Math.floor((seam.open - holeOf(this.m, 0)) / this.m.step));
    return seam.path.at(Math.max(0, holeOf(this.m, Math.max(k, 0)) + (k < 0 ? 0 : this.m.stitch)));
  }
  /** A breath goes through the cloth and the thread sways. */
  breathe(): void {
    const { s } = this;
    this.ripple.knock(s.side ? s.end[0] + s.end[1] * s.height * 0.8 : s.width * 0.8, s.height * 0.86, 130 * s.u, 92 * s.u);
    for (const t of this.tails) {
      t.sleeps = false;
      for (const n of t.rope) if (!n.pin) n.px -= 0.7 + this.rng() * 0.5;
    }
  }
  stroke(x: number, y: number, vx: number, vy: number): boolean {
    const speed = Math.hypot(vx, vy);
    if (this.on(x, y)) {
      this.hand = { x, y, for: 0.16 };
      return true;
    }
    if (speed < 260 || beyond(this.s, x, y) > 220) return false;
    this.gust(x, y, speed);
    return true;
  }
  /** Past the cloth a fast hand still makes wind: its end flutters. */
  private gust(x: number, y: number, speed: number): void {
    const { s } = this;
    const near = s.side ? { x: s.end[0] + s.end[1] * y - 26, y } : { x, y: s.end[0] + s.end[1] * x + 26 };
    this.wind = { ...near, for: 0.12, depth: Math.min(1, speed / 1400) * 17 * s.u };
  }
  press(x: number, y: number): boolean {
    this.piece = { ...this.piece, x, y, there: 0, held: true };
    this.shy = true;
    this.drawn = null;
    if (this.on(x, y)) this.start(x, y);
    return true;
  }
  private start(x: number, y: number): void {
    const path = new Path();
    path.add(x, y);
    this.drawn = newSeam(path);
  }
  drag(x: number, y: number, vx: number, vy: number): void {
    const p = this.piece;
    [p.x, p.y] = [x, y];
    if (!this.on(x, y)) {
      this.gust(x, y, Math.hypot(vx, vy));
      return;
    }
    this.hand = { x, y, for: 0.12 };
    if (!this.drawn) this.start(x, y);
    const seam = this.drawn;
    if (!seam || seam.path.length > LONGEST) return;
    seam.path.add(x, y);
    this.changed = true;
    if (seam.path.length > 5) this.shy = false;
    if (seam.path.length > 12 && !this.seams.includes(seam)) this.add(seam);
  }
  release(): void {
    this.own = null;
    this.piece.held = false;
    const seam = this.drawn;
    this.drawn = null;
    if (!seam || !this.seams.includes(seam)) return;
    seam.whole = true;
    if (seam.path.length < this.m.step * 0.8) seam.leaving = true;
  }
  /** Tight, then open and sewn again, then a shot, and so on. */
  poke(x: number, y: number): void {
    if (this.shots.some((q) => !q.gone)) return;
    const seam = [...this.seams].reverse().find((q) => q.sewn > 1e5 && !q.leaving) ?? null;
    const go = seam && !this.rip && !this.needle.seam ? this.go : 2;
    this.go = (go + 1) % 3;
    if (go === 0 && seam) this.tight = { seam, t: 0 };
    else if (go === 1 && seam) this.rip = { seam, wait: 0.42 };
    else this.fire(x, y);
    if (go < 2) this.ripple.knock(x, y, 34 * this.s.u, -240 * this.s.u);
  }
  private fire(x: number, y: number): void {
    const { s, rng } = this;
    const q = this.on(x, y) && beyond(s, x, y) < -44 * s.u ? { x, y } : { x: s.free.left + s.free.width * 0.6, y: s.free.top + s.free.height * 0.4 };
    this.shots.push(shotAt(q.x, q.y, 0, true, rng));
    // Two more, close behind each other, where they do not hit the first.
    const places: Point[] = [];
    for (let k = 0; k < 60 && places.length < 2; k++) {
      const p = { x: 50 + rng() * (s.sheet.width - 100), y: Math.max(s.sheet.top + 90, 60) + rng() * (s.height - Math.max(s.sheet.top + 90, 60) - 60) };
      if (beyond(s, p.x, p.y) < -60 * s.u && [q, ...places].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 130 * s.u)) places.push(p);
    }
    places.forEach((p, k) => this.shots.push(shotAt(p.x, p.y, 0.86 + k * 0.17, false, rng)));
    this.slow = 1.05;
  }

  // ---- a step ----
  get lively(): boolean {
    if (this.own) return true;
    const t = this.tails.some((q) => !q.sleeps);
    return !this.ripple.calm || t || this.shots.length > 0 || this.needle.mode !== "rest" || this.next.length > 0 || !!this.hand || !!this.wind || !!this.tight || !!this.rip || this.piece.held || this.piece.there > 0.01 || this.seams.some((q) => q.leaving || Math.abs(q.gather.x) > 0.01 || (q.whole && q.sewn > 1e5 && (q.chalk > 0.31 || (q.age < OVER_TEXT + 0.1 && this.overText(q)))));
  }
  /** Chalk or stitches look different from one frame to the next. */
  private get working(): boolean {
    return !!this.own || !!this.drawn || !!this.rip || this.needle.mode !== "rest" || this.seams.some((q) => q.leaving || !q.whole || q.chalk > 0.3 || Math.abs(q.gather.x) > 0.002 || Math.abs(q.gather.v) > 0.02);
  }
  step(dt: number): void {
    const { ripple, piece, needle } = this;
    this.changed ||= this.working;
    this.stepOwn(dt);
    // The chalk and the hand that writes.
    const k = 1 - Math.exp(-dt * (piece.held ? 26 : 9));
    piece.there += ((piece.held && this.on(piece.x, piece.y) ? 1 : 0) - piece.there) * k;
    piece.high += ((piece.held ? 0 : 60) - piece.high) * k;
    ripple.presses.length = 0;
    if (this.hand) {
      ripple.presses.push({ x: this.hand.x, y: this.hand.y, radius: 38 * this.s.u, depth: (piece.held ? -9 : -7) * this.s.u, speed: 26 });
      if (!piece.held) this.hand.for -= dt;
      if (this.hand.for <= 0) this.hand = null;
      if (piece.held && this.hand && !this.on(piece.x, piece.y)) this.hand = null;
    }
    if (this.wind) {
      ripple.presses.push({ x: this.wind.x, y: this.wind.y, radius: 64 * this.s.u, depth: this.wind.depth, speed: 22 });
      this.wind.for -= dt;
      if (this.wind.for <= 0) this.wind = null;
    }
    // Shots: time runs slower while the first one is being stopped.
    this.slow = Math.max(0, this.slow - dt);
    const calmly = this.slow > 0 ? 0.42 : 1;
    for (const q of this.shots) {
      const r = stepShot(q, dt * (q.first && !q.fell ? (q.hit ? 0.75 : 0.55) : 1), this.s.u, this.s.height);
      if (q.press) ripple.presses.push(q.press);
      if (r.hit) ripple.ring(q.x, q.y, 74 * this.s.u, 30 * this.s.u, (q.first ? 1150 : 640) * this.s.u);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) if (shotDone(this.shots[i])) this.shots.splice(i, 1);
    ripple.step(dt * calmly);
    this.stepSeams(dt);
    const done = needle.step(dt);
    if (done === "done") {
      const seam = needle.seam;
      const next = this.next.shift();
      if (seam) seam.age = 0;
      if (next) this.sew(next);
      else {
        if (seam) this.tie(seam);
        needle.goHome();
      }
    } else if (done === "home") ripple.knock(needle.pose.x, needle.pose.y, 24 * this.s.u, -130 * this.s.u);
    // The seam it hung on went: it is threaded to the one that stays.
    if (needle.mode === "rest" && !this.tails.length && !this.rip) {
      const seam = this.seams.findLast((q) => q.whole && q.sewn > 1e5 && !q.leaving);
      if (seam) this.tie(seam, 0);
    }
    this.stepTails(dt);
    this.changed ||= this.working;
    this.fill();
  }
  private stepSeams(dt: number): void {
    const { tight, rip } = this;
    if (tight) {
      tight.t += dt;
      if (tight.t > 1.05) this.tight = null;
    }
    if (rip) {
      const all = holeOf(this.m, stitchesIn(this.m, rip.seam.path.length));
      if (rip.seam.open > all) rip.seam.open = all;
      const was = Math.floor(rip.seam.open / this.m.step);
      rip.seam.open = Math.max(0, rip.seam.open - Math.max(620, all * 2.2) * dt);
      rip.seam.chalk = Math.min(1, rip.seam.chalk + dt * 1.6);
      const now = Math.floor(rip.seam.open / this.m.step);
      if (now !== was) {
        const p = rip.seam.path.at(rip.seam.open);
        this.ripple.knock(p.x, p.y, 20 * this.s.u, 300 * this.s.u);
      }
      if (rip.seam.open <= 0) {
        rip.wait -= dt;
        if (rip.wait <= 0) {
          Object.assign(rip.seam, { sewn: -1e6, open: Infinity });
          this.rip = null;
          this.sew(rip.seam);
        }
      }
    }
    for (const q of this.seams) {
      if (tight?.seam === q || Math.abs(q.gather.x) > 1e-3 || Math.abs(q.gather.v) > 1e-2) stepSpring(q.gather, tight?.seam === q ? 1 : 0, dt, tight?.seam === q ? 4.2 : 2.6, tight?.seam === q ? 0.62 : 0.32);
      if (q.whole && q.sewn > 1e5) {
        q.age += dt;
        if (rip?.seam !== q) q.chalk = Math.max(0.3, q.chalk - dt * 0.6);
        if (q.age > OVER_TEXT && this.overText(q)) q.leaving = true;
      }
      if (q.leaving) q.there -= dt * 2.6;
    }
    for (let i = this.seams.length - 1; i >= 0; i--) {
      if (this.seams[i].there > 0 || this.needle.seam === this.seams[i]) continue;
      const [q] = this.seams.splice(i, 1);
      this.next = this.next.filter((n) => n !== q);
      if (this.rip?.seam === q) this.rip = null;
      if (this.tight?.seam === q) this.tight = null;
      this.tails.forEach((t) => {
        if (t.seam === q) t.seam = null;
      });
    }
  }
  private stepTails(dt: number): void {
    const eye = this.needle.eye;
    for (const t of this.tails) {
      const [first, last] = [t.rope[0], t.rope[t.rope.length - 1]];
      if (t.seam) {
        const from = this.lastPoint(t.seam);
        const g = this.tight?.seam === t.seam ? Math.min(1, t.seam.gather.x) : 0;
        Object.assign(first, { x: from.x, y: from.y, pin: true });
        Object.assign(last, { x: eye.x, y: eye.y, pin: true });
        const far = Math.hypot(eye.x - from.x, eye.y - from.y);
        const was = t.segment;
        this.lay(t, t.seam);
        if (g > 0.01) t.sleeps = false;
        if (t.sleeps) continue;
        t.there = Math.min(1, t.there + dt * 2.4);
        const goal = g > 0.2 ? (far * 1.004) / (t.rope.length - 1) : t.goal;
        t.segment = was + (goal - was) * (1 - Math.exp(-dt * (g > 0.2 ? 22 : 9)));
        // Pulled tight it is a straight line.
        const k = 1 - Math.exp(-dt * (g > 0.2 ? 30 : 7));
        const n = t.rope.length - 1;
        t.rope.forEach((node, i) => {
          if (node.pin) return;
          const to = g > 0.2 ? { x: from.x + ((eye.x - from.x) * i) / n, y: from.y + ((eye.y - from.y) * i) / n } : t.lie[i];
          node.x += (to.x - node.x) * k;
          node.y += (to.y - node.y) * k;
        });
      } else {
        first.pin = last.pin = false;
        t.there -= dt * 2.4;
      }
      // It lies on the wool: heavy drag, little weight.
      stepRope(t.rope, dt, { segment: t.segment, gravity: 90 * this.s.u, drag: 6, iterations: 8, bend: 0.2 });
      this.spun = true;
      if (t.seam && t.there === 1 && this.tight?.seam !== t.seam && ropeSpeed(t.rope, dt) < 1.6 && Math.abs(t.segment - t.goal) < 0.02) t.sleeps = true;
    }
    this.tails = this.tails.filter((t) => t.there > 0);
  }

  // ---- what is seen ----
  private fill(): void {
    const { picture: p, s } = this;
    if (this.changed || this.spun) this.fillThreads();
    p.soft ||= this.changed;
    p.spun ||= this.changed || this.spun;
    this.changed = this.spun = false;
    p.rods = [...this.pins, this.needle.rod()];
    p.slugs = this.shots.flatMap((q) => slugOf(q, s.u) ?? []);
    p.marks = this.shots.filter((q) => q.mark > 0.01).map((q) => ({ x: q.press ? q.press.x : q.at.x, y: q.press ? q.press.y : q.at.y, radius: 21 * s.u, fresh: q.mark }));
    p.dents = this.shots.filter((q) => q.deep > 0.01).map((q) => ({ ...q.at, reach: 84 * s.u, deep: q.deep * 5.4 * s.u }));
    p.piece = this.piece.there > 0.01 && !this.shy ? { x: this.piece.x, y: this.piece.y, angle: this.piece.angle, size: 25 * Math.max(s.u, 0.8), there: this.piece.there, high: 6 + this.piece.high } : null;
    p.wave.fresh ||= !this.ripple.calm || !this.flat;
    this.flat = this.ripple.calm;
  }
  private fillThreads(): void {
    const { picture: p, m, s } = this;
    p.strandCount = this.fixed;
    p.pullCount = p.lineCount = 0;
    for (const q of this.seams) {
      const { path } = q;
      const drawing = q === this.drawn;
      const pts = path.points;
      for (let i = 0; i + 1 < pts.length; i += 2) {
        this.line(pts[i], pts[Math.min(i + 2, pts.length - 1)], 3.1 * Math.max(s.u, 0.75), q.chalk * Math.min(1, q.there * 1.5));
      }
      if (drawing && pts.length) this.line(pts[pts.length - 1], this.piece, 3.1 * Math.max(s.u, 0.75), q.chalk);
      const n = stitchesIn(m, path.length);
      const held = this.needle.seam === q && this.needle.mode === "sew";
      const r = 2.15 * Math.max(s.u, 0.72);
      for (let k = 0; k < n; k++) {
        const at = holeOf(m, k);
        if (!q.whole && at + m.stitch > path.length) break;
        const got = Math.min(m.stitch, q.sewn - at);
        const needled = held && at < this.needle.s;
        if (at >= q.open || (got <= 0 && !needled)) continue;
        const [a, b] = [path.at(at), path.at(at + m.stitch)];
        const tight = Math.max(0, q.gather.x);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const c = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        this.pull(mid.x, mid.y, (b.x - a.x) / c, (b.y - a.y) / c, m.stitch / 0.64, (0.62 + tight * 0.5) * q.there, (needled && got <= 0 ? 2.1 : 0.9 + 7.4 * q.gather.x) * s.u * q.there, (15 + 24 * tight) * s.u);
        if (got > 1) {
          const e = path.at(at + got);
          this.strand(a, e, r, false, got >= m.stitch, at, 0.6, got >= m.stitch ? 0.6 : 2, Math.min(1, q.there * 1.4));
        }
      }
    }
    if (this.needle.mode === "rest") {
      const { x, y, angle } = this.needle.pose;
      const d = this.needle.length * 0.14;
      this.pull(x + Math.cos(angle) * d, y + Math.sin(angle) * d, Math.cos(angle), Math.sin(angle), (this.needle.length * 0.16) / 0.64, 0.3, 1.5 * s.u, 12 * s.u);
    }
    for (const t of this.tails) {
      const r = 1.7 * Math.max(s.u, 0.72);
      const n = t.rope.length - 1;
      for (let i = 0; i < n; i++) {
        const up = (j: number) => 1 + 7 * s.u * Math.sin((Math.PI * j) / n) + (this.needle.lift * j) / n;
        this.strand(t.rope[i], t.rope[i + 1], r, false, false, i * t.segment, up(i), up(i + 1), Math.min(1, t.there * 1.4));
      }
    }
  }
}
