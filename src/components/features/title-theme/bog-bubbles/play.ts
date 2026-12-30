/** Pure: what happens in the bog, by itself and under a hand. No DOM and no GL here. */
import { between, clamp, lerp, smoothstep, type Point, type Rng } from "../kit";
import { domeAt, isStill, newBubble, STANDS, stepBubble, takeOver, tear, type Bubble } from "./bubbles";
import { stepFly, takeOff, type Fly, newFly, perchesOf, type Perch } from "./flies";
import { sweep, SPLAT_LIFE, stepDrops, stepMist, stepStrands, strandsFor, throwDrops, type Drop, type Mist, type Splat, type Strand } from "./flung";
import { ground, project, roomAt, spotAt, SUNK, type Bog } from "./layout";
import { Mud } from "./mud";
import { letterRests, MOST_DEEPER, newLetter, poseOf, stepLetter, type Letter, type LetterBox } from "./stand";

/** What a burst leaves in the mud: a fat ring that runs out and melts. */
export interface Scar {
  x: number;
  z: number;
  size: number;
  age: number;
  seed: number;
}
export const MOST_SCARS = 5;
/** Seconds until a scar is gone: a small one closes sooner. */
export const scarLife = (size: number): number => Math.min(3.9, 1.3 + size * 0.045);
export interface PlayParams {
  size: number;
  every: number;
  sink: number;
}
/** The third go: in = the bog breathes in, up = the dome lifts the title, over = it has burst and all settles. */
type Breath = { t: number; owed: number; dome: Bubble | null } | null;
const IN = 0.95;
const UP = 2.5;

export class Play {
  readonly mud: Mud;
  readonly letters: Letter[];
  scars: Scar[] = [];
  readonly flies: Fly[] = [];
  readonly perches: Perch[] = [];
  bubbles: Bubble[] = [];
  drops: Drop[] = [];
  splats: Splat[] = [];
  strands: Strand[] = [];
  mist: Mist[] = [];
  now = 0;
  gust = 0;
  /** The reeds are drawn in by the big breath. */
  tug = 0;
  goes = 0;
  breath: Breath = null;
  private inHand: { kind: "bubble"; bubble: Bubble } | { kind: "letter"; letter: Letter; from: Point; bubble: Bubble | null } | null = null;
  private pointer: { x: number; y: number; vx: number; vy: number; quiet: number } | null = null;
  /** When each seat gets its next dome. */
  private readonly due: number[];
  private nextBubble = 1.2;
  private nextSink: number;
  private nextFly = 6;
  private nextGust = 1.5;
  private gustEnd = 0;
  private waiting: { at: number; run: () => void }[] = [];

  constructor(readonly bog: Bog, boxes: readonly LetterBox[], tops: readonly ArrayLike<number>[], readonly params: PlayParams, readonly rng: Rng) {
    const { cam, area, height } = bog;
    const [a, b] = [ground(cam, area.left - 20, bog.shore[0].y - 8), ground(cam, area.left + area.width + 20, bog.shore[0].y - 8)];
    this.mud = new Mud(a.x, a.z - 8, b.x - a.x, ground(cam, 0, height + 6).z - a.z + 24);
    this.letters = boxes.map((box) => newLetter(box, bog.logo.width / 2));
    // The bog is at it already when one comes.
    this.due = bog.seats.map(() => 0);
    [2, 0, 3, 1, 4].forEach((i) => bog.seats[i] && (this.raise(i).ripe = STANDS));
    tops.forEach((t, letter) => perchesOf(t, boxes[letter].left, boxes[letter].right).forEach((p) => this.perches.push({ letter, ...p })));
    const size = bog.kind === "phone" ? 1.7 : 1.5;
    const seats = this.seats();
    if (seats.length > 1) this.flies.push(newFly(rng, 0, seats[0], size), newFly(rng, 1, seats[1], size));
    this.nextSink = 3.2 + rng() * 2;
    this.step(0, null);
  }

  /** Two perches far apart: near the ends of the word. */
  private seats(): number[] {
    const by = this.perches.map((p, i) => ({ i, x: this.letters[p.letter].x + p.u })).filter((p) => this.offHim(p.i)).sort((a, b) => a.x - b.x);
    return by.length < 2 ? [] : [by[Math.min(1, by.length - 2)].i, by[by.length - 1].i];
  }

  /** Where the title comes close to him, they sit on the letters away from his sleeve. */
  private offHim(perch: number): boolean {
    const p = this.perches[perch];
    return this.bog.kind === "phone" || this.bog.cam.cx + this.letters[p.letter].x + p.u < this.bog.him - 96;
  }

  private later(seconds: number, run: () => void): void {
    this.waiting.push({ at: this.now + seconds, run });
  }

  /** Everything the letters stand on: the sheet and the domes under it. */
  floor(x: number, z: number): number {
    return this.bubbles.reduce((h, b) => Math.max(h, domeAt(b, x, z)), 0) + this.mud.at(x, z);
  }
  letterAt(x: number, y: number): Letter | null {
    const { cam, foot } = this.bog;
    const X = x - cam.cx;
    const Y = foot - y;
    return this.letters.find((l) => X > l.x + l.side.x + l.box.left - (l.box.left + l.box.right) / 2 - 2 && X < l.x + l.side.x + (l.box.right - l.box.left) / 2 + 2 && Y > l.lift.x - 2 && Y < l.lift.x + l.box.height) ?? null;
  }
  seatOf(perch: number): { x: number; y: number } {
    const p = this.perches[perch];
    const at = poseOf(this.letters[p.letter], p.u, p.v);
    return { x: this.bog.cam.cx + at.x, y: this.bog.foot - at.y };
  }

  /* ------------------------------------------------------------ bubbles */

  blow(x: number, z: number, most: number, more: { grow?: number; held?: boolean; full?: number; seat?: number; until?: number } = {}): Bubble {
    const b = newBubble(this.rng, { x, z, most, ...more });
    this.bubbles.push(b);
    return b;
  }
  /** A dome comes up in its seat, stands there and bursts when it is its turn: one after the other, and the bog lies still in between. */
  private raise(i: number): Bubble {
    const s = this.bog.seats[i];
    const last = this.bubbles.reduce((n, b) => (b.seat >= 0 && b.until < 1e8 ? Math.max(n, b.until) : n), this.now - 4);
    const until = last + this.params.every * between(this.rng, 1.7, 2.4);
    return this.blow(s.x, s.z, s.room * this.params.size * between(this.rng, 0.82, 1), { seat: i, until, grow: 1.3 + s.room * 0.02 });
  }
  /** The dome under a point of the screen. */
  private domeUnder(x: number, y: number): Bubble | null {
    const { cam } = this.bog;
    return (
      this.bubbles.find((b) => {
        if (b.torn >= 0 || b.lump || b.held || b.h < 6) return false;
        const p = project(cam, b.x, 0, b.z);
        return ((x - p.x) / (b.r * p.w)) ** 2 + ((y - p.y) / ((y < p.y ? b.h : b.r * 0.34) * p.w)) ** 2 < 1;
      }) ?? null
    );
  }

  private burst(b: Bubble): void {
    if (b.torn >= 0) return;
    tear(b);
    const { rng } = this;
    const big = b.r;
    const [px, ph, pz] = [b.x + b.at[0] * b.r, b.h * (0.35 + 0.65 * b.at[1]), b.z + b.at[2] * b.r];
    this.mud.push(b.x, b.z, b.r * 0.75 + 4, -(70 + Math.min(big, 90) * 2.4));
    if (big > 7) {
      this.scars = this.scars.filter((s) => Math.hypot(s.x - b.x, s.z - b.z) > big * 0.8).slice(1 - MOST_SCARS);
      this.scars.push({ x: b.x, z: b.z, size: big, age: 0, seed: rng() });
    }
    if (b.seat >= 0) {
      this.due[b.seat] = this.now + between(rng, 0.5, 1.4);
      if (this.nextBubble < 1e8) this.nextBubble = this.now + between(rng, 0.2, 1.2);
    }
    throwDrops(this.drops, rng, { x: px, h: ph, z: pz }, Math.round(clamp(2 + big / 9, 2, 13)), 90 + Math.min(big, 120) * 3, 1 + Math.min(big, 100) * 0.035);
    const at = project(this.bog.cam, px, ph, pz);
    this.mist.push({ x: at.x, y: at.y, vx: between(rng, -5, 7), size: (9 + big * 0.55) * at.w, age: 0, life: between(rng, 1.3, 1.9), seed: rng(), dense: clamp(0.16 + big / 150, 0.16, 0.62) });
    // What stood on it falls.
    for (const l of this.letters) {
      const under = domeAt(b, l.x + l.side.x, 0);
      if (under > 4) {
        l.lift.v += 40 + under * 3.4;
        l.slant = clamp(((l.x - b.x) / Math.max(b.r, 20)) * 0.2 + between(rng, -0.05, 0.05), -0.2, 0.2);
        this.later(1.5 + rng() * 0.5, () => (l.slant = 0));
      }
    }
    for (const f of this.flies) {
      const d = Math.hypot(f.x - at.x, f.y - at.y);
      if (f.sitting && d < 40 + big * 1.6) this.flush(f);
    }
    if (big > 9) {
      this.later(b.most < 40 ? 0.2 : 0.26, () => {
        this.bubbles.push(newBubble(rng, { x: b.x, z: b.z, most: Math.min(24, big * 0.36), lump: true, full: 0.72 }));
        this.mud.push(b.x, b.z, big * 0.5, -60);
      });
    }
  }

  private flush(f: Fly): void {
    const free = this.perches.map((_, i) => i).filter((i) => this.offHim(i) && this.flies.every((o) => o.perch !== i || o === f));
    const to = free.length ? free[Math.floor(this.rng() * free.length)] : f.perch;
    takeOff(f, this.rng, to, this.air());
  }
  private air(): { left: number; right: number; top: number; bottom: number } {
    const { logo, area, him, foot, kind } = this.bog;
    const right = kind === "phone" ? area.width - 30 : Math.min(him - 60, logo.left + logo.width + 170);
    return { left: Math.max(26, logo.left - 10), right: Math.max(logo.left + logo.width * 0.7, right), top: area.top + 34 + 24 * (this.flies[0]?.size ?? 1), bottom: foot - 70 };
  }
  swapFlies(): void {
    const [a, b] = this.flies;
    if (!b || !a.sitting || !b.sitting) return;
    const [p, q] = [a.perch, b.perch];
    takeOff(a, this.rng, q, this.air(), 2);
    this.later(0.35, () => b.sitting && takeOff(b, this.rng, p, this.air(), 1));
  }

  /** A letter goes down a finger's width with a bubble at its foot, then the bog burps it up again. */
  sink(i: number): void {
    const l = this.letters[i];
    if (!l || l.held || l.free || l.deeper) return;
    l.deeper = MOST_DEEPER * 0.92;
    l.slant = between(this.rng, -0.035, 0.035);
    const half = (l.box.right - l.box.left) / 2;
    const side = this.rng() < 0.5 ? -1 : 1;
    this.later(1.15, () => {
      const b = this.blow(l.x + side * half * between(this.rng, 0.5, 0.95), 15, between(this.rng, 12, 16), { grow: 1.5 });
      this.later(1.72, () => this.burst(b));
      this.later(1.78, () => {
        l.deeper = 0;
        l.slant = side * -0.06;
        l.lift.v += 135;
        l.turn.v -= side * 0.5;
        this.mud.push(l.x, 6, half * 0.8, -60);
        throwDrops(this.drops, this.rng, { x: l.x + side * half, h: 3, z: 8 }, 3, 130, 2);
        this.later(0.9, () => (l.slant = 0));
      });
    });
  }

  /* ------------------------------------------------------------ the hand */

  /** True when the press is ours. */
  press(x: number, y: number): boolean {
    if (this.breath) return this.over(x, y);
    const l = this.letterAt(x, y);
    const spot = l ? { x: x - this.bog.cam.cx, z: -8 } : spotAt(this.bog, x, y);
    if (!spot) return false;
    // However near the bank: a press always gives something to see.
    const room = Math.max(roomAt(this.bog, spot.x, spot.z), 30) * this.params.size;
    const there = l ? null : this.domeUnder(x, y);
    if (there) takeOver(there, Math.max(room, 60));
    const bubble = there ?? this.blow(spot.x, spot.z, l ? Math.min(room, 86) : room, { held: true });
    if (!there) this.mud.dent(spot.x, spot.z, 16, -9);
    this.inHand = l ? { kind: "letter", letter: l, from: { x, y }, bubble } : { kind: "bubble", bubble };
    return true;
  }
  over(x: number, y: number): boolean {
    return this.letterAt(x, y) !== null || spotAt(this.bog, x, y) !== null;
  }
  drag(x: number, y: number): void {
    const h = this.inHand;
    if (!h || h.kind !== "letter") return;
    const [dx, dy] = [x - h.from.x, h.from.y - y];
    const l = h.letter;
    if (h.bubble) {
      if (Math.hypot(dx, dy) < 7) return;
      // It is the letter that is wanted: the bubble goes flat.
      h.bubble.gone = true;
      h.bubble = null;
      l.held = true;
      l.pull = { x: 0, y: 0 };
      this.tie(l, 7);
    }
    // It comes out by any pull, also a sideways one.
    const up = Math.max(dy, Math.abs(dx) * 0.55);
    l.pull = { x: clamp(dx, -190, 190), y: clamp(up, -6, Math.max(40, this.bog.logo.top - this.bog.area.top + 20)) };
  }
  /** Mud that hangs between a letter's foot and the bog. */
  private tie(l: Letter, n: number): void {
    const half = (l.box.right - l.box.left) / 2;
    const spots = Array.from({ length: n }, (_, i) => ({ u: lerp(-half + 5, half - 5, i / (n - 1)) + between(this.rng, -4, 4), v: l.box.bottom + 1.5 }));
    this.strands.push(...strandsFor(this.rng, this.letters.indexOf(l), spots, l.x + l.side.x));
  }
  release(): void {
    const h = this.inHand;
    this.inHand = null;
    if (!h) return;
    if (h.kind === "letter" && !h.bubble) {
      h.letter.held = false;
      h.letter.pull = { x: 0, y: 0 };
      h.letter.slant = clamp(h.letter.turn.x, -0.14, 0.14);
      this.later(1.7, () => (h.letter.slant = 0));
      this.goes++;
      if (this.goes % 3 === 0) this.later(1.1, () => this.breathe());
      return;
    }
    const b = h.bubble;
    if (!b) return;
    this.go(b);
  }

  /** A bubble of the hand is let go: each go ends differently. */
  private go(b: Bubble): void {
    this.goes++;
    const kind = this.goes % 3;
    // A tap alone still makes one that is worth seeing.
    const wait = Math.max(0, 0.34 - b.age);
    this.later(wait, () => this.burst(b));
    if (kind === 2) this.answer(b, wait + 0.45);
    if (kind === 0) this.later(wait + 0.75, () => this.breathe());
  }
  /** The second go: the bog answers. The gas runs on under the word and every letter gets its own burp. */
  private answer(b: Bubble, wait: number): void {
    const order = this.letters.map((l) => l).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x));
    order.forEach((l, i) => {
      const half = (l.box.right - l.box.left) / 2;
      this.later(wait + i * 0.24, () => {
        if (l.held) return;
        const c = this.blow(l.x + between(this.rng, -0.3, 0.3) * half, i % 2 ? 12 : -12, between(this.rng, 17, 27), { grow: 0.42 });
        this.later(0.5, () => {
          this.burst(c);
          l.lift.v += 250 + this.rng() * 70;
          this.tie(l, 3);
          l.slant = (i % 2 ? 1 : -1) * between(this.rng, 0.06, 0.13);
          this.later(1.2, () => (l.slant = 0));
        });
      });
    });
  }

  /** The third go: the whole bog takes a breath and lifts the title on one enormous dome. */
  breathe(): void {
    if (this.breath) return;
    this.breath = { t: 0, owed: 0, dome: null };
    this.bubbles.filter((b) => b.torn < 0 && !b.lump).forEach((b) => this.burst(b));
    this.due.forEach((_, i) => (this.due[i] = this.now + IN + UP + 1.1 + i * 0.55));
  }
  private stepBreath(dt: number): void {
    const b = this.breath;
    if (!b) return;
    b.t += dt;
    if (b.t < IN) {
      // In: the mud sinks towards the word, reeds and letters are drawn along.
      const k = Math.sin((Math.PI * b.t) / IN);
      this.tug = k;
      b.owed += dt;
      const much = b.owed * 60;
      if (much > 1.9) {
        b.owed = 0;
        this.mud.push(0, 0, 210, -34 * k * much);
      }
      const a = this.rng() * 6.28;
      const r = between(this.rng, 120, 300);
      this.mud.carry(Math.cos(a) * r, Math.sin(a) * r * 0.6, 60, -Math.cos(a) * 4.8 * k, -Math.sin(a) * 4.8 * k);
      this.letters.forEach((l) => (l.slant = -clamp(l.x / 250, -1, 1) * 0.055 * k));
      return;
    }
    if (!b.dome) {
      const { logo, area, kind } = this.bog;
      // Only as high as there is room over the title.
      const high = clamp(logo.top - area.top - (kind === "phone" ? 6 : 34), 34, 92);
      const wide = logo.width * 0.62;
      b.dome = newBubble(this.rng, { x: 0, z: -14, most: wide, grow: UP, full: high / wide });
      b.dome.at = [0.1, 0.985, 0.14];
      this.bubbles.push(b.dome);
      this.letters.forEach((l) => (l.slant = 0));
      this.flies.forEach((f) => f.sitting && this.flush(f));
    }
    this.tug = -0.9 * smoothstep(IN, IN + 0.8, b.t) * (1 - smoothstep(IN + UP, IN + UP + 0.7, b.t));
    if (b.dome.torn < 0) return;
    this.breath = null;
    this.later(0.7, () => (this.tug = 0));
  }
  private bigBurst(b: Bubble): void {
    const { rng } = this;
    tear(b);
    this.mud.push(0, 0, 190, -150);
    for (let i = 0; i < 6; i++) throwDrops(this.drops, rng, { x: between(rng, -210, 210), h: b.h * 0.7, z: between(rng, -20, 60) }, 6, 330, 4.6);
    for (const x of [-150, 0, 150]) {
      const at = project(this.bog.cam, x, 40, 0);
      this.mist.push({ x: at.x, y: at.y, vx: between(rng, -8, 8), size: 66, age: 0, life: between(rng, 1.7, 2.3), seed: rng(), dense: 0.42 });
    }
    this.letters.forEach((l, i) => {
      l.free = true;
      l.lift.v += 150 + rng() * 90;
      l.turn.v += between(rng, -1.5, 1.5);
      l.slant = between(rng, 0.05, 0.12) * (i % 2 ? 1 : -1);
      this.later(1.4 + rng() * 0.6, () => (l.slant = 0));
      const half = (l.box.right - l.box.left) / 2;
      for (let n = 0; n < 5; n++) this.later(0.05 + rng() * 0.3, () => this.splat(i, between(rng, -half * 0.8, half * 0.8), between(rng, l.box.height * 0.25, l.box.height * 0.9), between(rng, 2.4, 5.4)));
    });
  }

  splat(letter: number, u: number, v: number, r: number): void {
    if (this.splats.filter((s) => s.letter === letter).length > 6) return;
    this.splats.push({ letter, u, v, r, age: 0, dripped: false });
  }

  /* ------------------------------------------------------------ time */

  touch(p: { x: number; y: number; vx: number; vy: number } | null): void {
    this.pointer = p && { ...p, quiet: 0 };
  }

  private stepHand(dt: number): void {
    const p = this.pointer;
    if (!p || this.inHand?.kind === "letter") return;
    p.quiet += dt;
    const { cam } = this.bog;
    const spot = p.quiet < 0.12 ? spotAt(this.bog, p.x, p.y) : null;
    if (!spot) return;
    const w = project(cam, 0, 0, spot.z).w;
    const speed = Math.hypot(p.vx, p.vy);
    this.mud.dent(spot.x, spot.z, 19, -8 - Math.min(6, speed * 0.008));
    this.mud.carry(spot.x, spot.z, 24, clamp((p.vx / w) * dt, -7, 7) * 0.7, clamp((p.vy / w) * dt * 2.2, -9, 9) * 0.6);
  }

  /** What a dome near the pointer leans by. */
  private leanOf(b: Bubble): { x: number; z: number } | null {
    const p = this.pointer;
    if (!p || p.quiet > 2.5 || b.most > 200) return null;
    const at = project(this.bog.cam, b.x, b.h * 0.6, b.z);
    const [dx, dy] = [p.x - at.x, p.y - at.y];
    const d = Math.hypot(dx, dy);
    if (d > 190 || d < 1) return null;
    const k = 0.42 * (1 - d / 190) * Math.min(1, d / 26);
    return { x: (dx / d) * k, z: (dy / d) * k };
  }

  step(dt: number, wind: number | null): void {
    this.now += dt;
    const { now, rng, params } = this;
    for (const w of this.waiting.filter((o) => o.at <= now)) w.run();
    sweep(this.waiting, (w) => w.at <= now);
    this.stepHand(dt);
    this.stepBreath(dt);
    if (!this.breath && !this.inHand) {
      this.due.forEach((at, i) => {
        if (at <= now && !this.bubbles.some((b) => b.seat === i)) this.raise(i);
      });
      if (now > this.nextBubble) this.ownBubble();
      if (now > this.nextSink) {
        this.nextSink = now + params.sink * between(rng, 0.7, 1.4);
        this.sink(Math.floor(rng() * this.letters.length));
      }
      if (now > this.nextFly) {
        this.nextFly = now + between(rng, 14, 28);
        if (rng() < 0.55) this.swapFlies();
        else {
          const f = this.flies[Math.floor(rng() * this.flies.length)];
          if (f?.sitting) this.flush(f);
        }
      }
    }
    if (now > this.nextGust) {
      this.gustEnd = now + between(rng, 2.6, 4.4);
      this.nextGust = this.gustEnd + between(rng, 14, 26);
    }
    const blows = wind ?? (now < this.gustEnd ? Math.sin(Math.PI * clamp(1 - (this.gustEnd - now) / 3.4, 0, 1)) : 0);
    this.gust += (blows - this.gust) * (1 - Math.exp(-dt * 2.6));

    for (const b of [...this.bubbles]) {
      if (stepBubble(b, dt, this.leanOf(b), now)) {
        if (b === this.breath?.dome) this.bigBurst(b);
        else this.burst(b);
      }
      // A held one that is as large as it gets quivers, and goes off by itself in the end.
      if (b.held && b.age > 5.5) this.release();
    }
    sweep(this.bubbles, (b) => b.gone);
    for (const s of this.scars) s.age += dt;
    sweep(this.scars, (s) => s.age > scarLife(s.size));

    this.letters.forEach((l, i) => {
      const [x, half] = [l.x + l.side.x, (l.box.right - l.box.left) * 0.3];
      const [a, c] = [this.floor(x - half, 0), this.floor(x + half, 0)];
      const { heard, speed } = stepLetter(l, { h: (a + c) / 2, slope: clamp((a - c) / (2 * half), -0.6, 0.6) }, dt);
      if (heard === "loose") {
        this.mud.push(l.x, 2, 30, 150);
        throwDrops(this.drops, rng, { x: l.x + l.side.x, h: 8, z: 6 }, 7, 170, 2.6);
      } else if (heard === "plop" && speed > 60) {
        const k = clamp(speed / 420, 0.2, 1);
        this.mud.push(x, 3, half * 1.7, -210 * k);
        throwDrops(this.drops, rng, { x: x + between(rng, -half, half), h: 3, z: 9 }, Math.round(3 + 8 * k), 110 + 170 * k, 1.6 + 2.2 * k);
        const at = project(this.bog.cam, x, 6, 10);
        this.mist.push({ x: at.x, y: at.y, vx: 0, size: 26, age: 0, life: 1.2, seed: rng(), dense: 0.18 * k });
      }
      if (l.held && l.free) this.mud.dent(l.x + l.side.x * 0.2, 2, half * 1.3, -7);
      for (const f of this.flies) if (f.sitting && this.perches[f.perch].letter === i && (l.held || Math.abs(l.lift.v) > 120)) this.flush(f);
    });

    this.mud.step(dt, this.inHand ? 60 : 30);
    const right = (this.bog.him - 20 - this.bog.cam.cx) * (this.bog.kind === "phone" ? 9 : 1);
    stepDrops(this.drops, dt, (x, z) => this.mud.at(x, z), (d) => this.mud.push(d.x, d.z, 6 + d.r * 1.4, -22 - 12 * d.r), (d) => this.catches(d), right);
    for (const s of this.splats) {
      s.age += dt;
      const t = Math.max(0, s.age - 0.3);
      if (!s.dripped && s.v - s.r * (1.6 * t + 1.5 * t * t) < SUNK + 4) s.dripped = true;
      else if (!s.dripped && s.age > 1.9) {
        s.dripped = true;
        const at = poseOf(this.letters[s.letter], s.u, s.v - s.r * (1.6 * t + 1.5 * t * t));
        this.drops.push({ x: at.x, h: at.y, z: 4, vx: 0, vh: 0, vz: 4, r: s.r * 0.45, age: 0, done: false, tie: { x: 0, h: 0, z: 0, until: 0 } });
      }
    }
    sweep(this.splats, (s) => s.age > SPLAT_LIFE);
    stepStrands(this.strands, dt, (s) => this.strandTop(s), (x, h, r) => this.drops.push({ x, h, z: 3, vx: 0, vh: 0, vz: 0, r, age: 0, done: false, tie: { x: 0, h: 0, z: 0, until: 0 } }));
    stepMist(this.mist, dt);
    for (const f of this.flies) stepFly(f, dt, this.seatOf(f.perch));
  }

  strandTop(s: Strand): { x: number; h: number } {
    const at = poseOf(this.letters[s.letter], s.u, s.v);
    return { x: at.x, h: at.y };
  }

  /** A drop that crosses the letters' row sticks to the letter it meets. */
  private catches(d: Drop): boolean {
    const i = this.letters.findIndex((l) => Math.abs(d.x - l.x - l.side.x) < (l.box.right - l.box.left) / 2 - 4);
    const l = this.letters[i];
    if (!l || d.h < 8 || d.h > l.box.height - 10 || d.r < 1.4) return false;
    this.splat(i, d.x - l.x - l.side.x, d.h - l.lift.x + SUNK, Math.min(4.6, d.r * 1.15));
    return true;
  }

  private ownBubble(): void {
    const { rng, params, bog } = this;
    // A little one: often two come close together, then for a while none.
    this.nextBubble = this.now + params.every * (rng() < 0.35 ? 0.16 : this.due.length > 1 ? 4 : between(rng, 1.2, 2.6));
    const v = bog.vents[Math.floor(rng() * bog.vents.length)];
    if (!v || this.bubbles.length > 7 || this.bubbles.some((b) => Math.hypot(b.x - v.x, b.z - v.z) < b.most + 26)) return;
    const p = project(bog.cam, v.x, 0, v.z);
    const text = bog.rows.some((r) => p.x > r.left - 30 && p.x < r.left + r.width + 30 && p.y > r.top - 6 && p.y < r.top + r.height + 40);
    const room = roomAt(bog, v.x, v.z);
    const most = Math.min(room, text ? 10 : between(rng, 10, 19)) * params.size;
    if (most > 6) this.blow(v.x, v.z, most);
  }

  /** Quick things are on the move: every frame counts. */
  get lively(): boolean {
    return (
      this.inHand !== null || this.breath !== null || this.drops.length > 0 || this.strands.length > 0 ||
      this.bubbles.some((b) => b.held || b.lump || b.torn >= 0 || b.ripe > 0.88 || b.most > 200) ||
      this.flies.some((f) => !f.sitting || f.since < 0.8) || this.letters.some((l) => !letterRests(l)) || (this.pointer !== null && this.pointer.quiet < 0.3)
    );
  }
  /** Something still creeps: a bubble swelling, the mud closing, a splat running down, mist, the wind. */
  get creeping(): boolean {
    return this.bubbles.some((b) => !isStill(b)) || this.scars.length > 0 || this.splats.length > 0 || this.mud.stir > 0 || this.mist.length > 0 || this.gust > 0.01 || Math.abs(this.tug) > 0.01 || this.now < this.gustEnd;
  }
  /** Milliseconds until something happens by itself. */
  get quietFor(): number {
    const stands = this.bubbles.filter((b) => b.rests).map((b) => b.until);
    const next = Math.min(...this.due.filter((_, i) => !this.bubbles.some((b) => b.seat === i)), ...stands, this.nextBubble, this.nextSink, this.nextFly, this.nextGust, ...this.waiting.map((w) => w.at));
    return Math.max(0, (next - this.now) * 1000);
  }
  /** Nothing more by itself: for measuring what stillness costs. */
  hush(): void {
    this.nextBubble = this.nextSink = this.nextFly = this.nextGust = 1e9;
    this.waiting = [];
    this.due.fill(1e9);
    for (const b of this.bubbles) if (b.seat >= 0) b.until = 1e9;
  }
  /** Time that passed asleep. */
  skip(seconds: number): void {
    this.now += seconds;
  }
}
