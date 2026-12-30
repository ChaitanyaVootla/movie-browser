/**
 * What happens on the stage. The silk hangs over the last letter; a hand or an unseen one takes it, lays it over a letter,
 * and the letter that was under it is gone (or back). First go: it comes up through the boards. Second: it comes up
 * somewhere else first. Third: the silk covers the whole title, and more comes back than went. Knows no canvas.
 */
import { clamp, lerp, smoothstep } from "../kit";
import { actorOf, moveActor, type Actor, type Shapes } from "./letters";
import { Sheet, type Air, type Hold } from "./sheet";
import { ACROSS, CHIN, farAt, SMALL, type Pleat, type Stage } from "./stage";

interface Hand extends Hold {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  start: number;
  time: number;
  arc: number;
  /** Lets go when it has arrived. */
  brief: boolean;
}
type Place = { u: number; v?: number; x: number; y: number; z?: number; wide?: number; brief?: boolean; pleat?: Pleat };

/** The two points a hand opens the silk by, and where they are from it (in letters' heights). */
const SPREAD = [
  { u: 0.08, x: -0.66, y: -0.66 },
  { u: 0.62, x: 0.66, y: -0.88 },
] as const;
/** Seconds a letter stays away. */
const AWAY = 0.95;
const MOST_AWAY = 3;
const TAU = Math.PI * 2;
/** Cells across the grid that tells what is covered. */
const GRID = 128;

export class Play {
  t = 0;
  /** The sheet that is on stage. */
  silk: Sheet;
  shown = true;
  readonly small: Sheet;
  private large: Sheet | null = null;
  readonly actors: Actor[];
  private hands: Hand[] = [];
  private script: { at: number; run: () => void }[] = [];
  /** The hand of the visitor: where it is, where the silk in it is, and which hooks still hold against it. */
  private grip: { x: number; y: number; gx: number; gy: number; node: number; soft: number; open: number } | null = null;
  private pressed: { x: number; y: number } | null = null;
  private taken = 0;
  private lost: Actor | null = null;
  /** 0, 1, 2: which of the three is next. */
  go = 0;
  private busy = false;
  /** The great silk is on: nobody can take it. */
  private great = false;
  private stirred = 0;
  private gust = -9;
  private gustX = 1;
  private weight = 1;
  private falling = false;
  /** 1 = the silk moves freely, 0 = it has come to rest. */
  private ease = 1;
  /** Where the visitor's light is, and how strong. */
  lamp = { x: 0, y: 0, on: 0 };
  private near = 0;

  constructor(
    readonly stage: Stage,
    readonly shapes: Shapes,
    private readonly rng: () => number,
  ) {
    const { silk, cap } = stage;
    this.small = new Sheet(ACROSS, clamp(Math.round((ACROSS * silk.h) / silk.w), 16, 34), silk.w, silk.h);
    this.silk = this.small;
    this.actors = stage.letters.map((l, i) => actorOf(l, i, stage.floors[l.line]));
    const [a, b] = stage.hooks;
    const cell = silk.w / (ACROSS - 1);
    this.small.lay((u, v) => {
      const at = (h: typeof a) => {
        const d = Math.round((u - h.u) * (ACROSS - 1));
        const f = h.pleat;
        const n = clamp(d, -f.points, f.points);
        // What nobody holds falls down beside the last held point.
        const past = Math.abs(d - n) * cell;
        return { past, x: h.x + n * cell * f.squeeze + Math.sign(d - n) * ((h === a) === u > h.u ? 0 : past * 0.4), y: h.y + n * cell * f.squeeze * f.tilt, z: f.depth * cell * (1 + Math.cos((n * TAU) / f.every)) };
      };
      const [p, q] = [at(a), at(b)];
      if (u > a.u && u < b.u && p.past && q.past) {
        const k = p.past / (p.past + q.past);
        const sag = Math.sin(k * Math.PI);
        return [lerp(p.x, q.x, k), lerp(p.y, q.y, k) + sag * cap * 0.1 + v * silk.h * 0.98, shapes.deep + 6 + lerp(p.z, q.z, k) * (1 - sag)];
      }
      const near = p.past <= q.past ? p : q;
      return [near.x, near.y + near.past * 0.9 + v * silk.h * 0.98, Math.max(4, shapes.deep + 4 + near.z - near.past * 0.4)];
    });
    this.home(0);
  }

  /** One step of the time before it is seen, in which the silk comes to rest. Null when it hangs. */
  settle(): Air | null {
    if (this.hung >= 140) return null;
    this.hung++;
    this.small.hold(this.hands);
    return this.air(this.hung < 95 ? 1.6 : 6);
  }
  private hung = 0;
  /** What moves the sheet in the coming frame. */
  now: Air | null = null;

  private air(drag: number): Air {
    const s = this.stage;
    const k = s.cap / 80;
    const g = this.t - this.gust;
    const blow = g > 0 && g < 1.5 ? Math.sin((g / 1.5) * Math.PI) ** 2 : 0;
    return {
      gravity: 2300 * k,
      drag,
      billow: 7,
      press: 300 * k * this.weight,
      windX: blow * 95 * k * this.gustX,
      windY: -blow * 26 * k,
      windZ: blow * 120 * k * Math.sin(g * 9),
      floor: this.falling ? s.floors[1] + 3 : 1e6,
      wall: !this.great,
      ease: this.ease,
      every: this.grip || (this.busy && !this.great) ? 0.09 : 0.25,
    };
  }

  /** Unseen hands take the sheet at some points and bring those there. */
  private carry(cloth: Sheet, places: readonly Place[], time: number, arc = 0): void {
    this.hands = places.map((p) => {
      const node = cloth.node(p.u, p.v ?? 0);
      return { node, pleat: p.pleat, wide: p.wide ?? (cloth === this.small ? 2 : 0), x: cloth.p[node * 4], y: cloth.p[node * 4 + 1], z: cloth.p[node * 4 + 2], from: [cloth.p[node * 4], cloth.p[node * 4 + 1], cloth.p[node * 4 + 2]], to: [p.x, p.y, p.z ?? this.shapes.deep + 4], start: this.t, time, arc, brief: p.brief ?? false };
    });
  }
  /** Where every unseen hand is now. */
  private place(dt: number): void {
    if (this.hands.some((h) => h.brief && this.t > h.start + h.time)) this.hands = this.hands.filter((h) => !h.brief || this.t <= h.start + h.time);
    for (const h of this.hands) {
      const p = h.time > 0 ? clamp((this.t + dt - h.start) / h.time, 0, 1) : 1;
      const e = p * p * (3 - 2 * p);
      const up = Math.sin(Math.PI * e);
      h.x = h.from[0] + (h.to[0] - h.from[0]) * e;
      h.y = h.from[1] + (h.to[1] - h.from[1]) * e - h.arc * up;
      h.y = this.below(h.x, h.y);
      h.z = h.from[2] + (h.to[2] - h.from[2]) * e + Math.min(50, h.arc) * up;
    }
  }
  /** Not over the faces, where those are above the title; the great silk hides everything for a moment. */
  private below(x: number, y: number): number {
    const r = this.stage.roof;
    return r && !this.great && x > r.x ? Math.max(r.y, y) : y;
  }
  private home(time: number, arc = 0): void {
    const { cap } = this.stage;
    const b = this.stage.hooks[1];
    // A third hand leads the loose corner to its side, so that the letter shows through the smooth part.
    const lead: Place[] = time > 0 ? [{ u: 0.97, v: 0.04, x: b.x + cap * 0.42, y: b.y + cap * 0.95, z: this.shapes.deep + 34, wide: 0, brief: true }] : [];
    this.carry(this.small, [...this.rest(), ...lead], time, arc);
  }
  /** How it hangs when nobody plays: gathered along its upper edge. */
  private rest(): Place[] {
    return this.stage.hooks.map(({ u, x, y, pleat }) => ({ u, x, y, pleat, wide: pleat.points }));
  }
  /** Two points of the sheet over the corners of a letter. */
  private over(a: Actor): Place[] {
    const { letters, cap, silk, floors } = this.stage;
    if (a.look === letters.length - 1 && a.x === letters[a.look].x) return this.rest();
    const l = letters[a.look];
    const top = a.floor - (floors[l.line] - l.y);
    const wide = l.w + cap * 0.14;
    const du = (wide / silk.w) * 1.05 + 0.08;
    return [
      { u: 0.4 - du / 2, x: a.x - cap * 0.09, y: top - cap * 0.03 },
      { u: 0.4 + du / 2, x: a.x + l.w + cap * 0.05, y: top - cap * 0.05 },
    ];
  }

  private at(delay: number, run: () => void): void {
    this.script.push({ at: this.t + delay, run });
  }
  private clear(): void {
    this.script = [];
    this.busy = false;
    for (const a of this.actors) {
      if (!a.sent) continue;
      a.sent = a.here = false;
      this.back(a);
    }
  }

  private take(a: Actor): void {
    [a.here, a.keep, a.going, a.dy, a.vy, a.since] = [false, true, "still", 0, 0, this.t];
    this.taken++;
    this.lost = a;
  }
  private lift(a: Actor, wait = 0): void {
    const l = this.stage.letters[a.look];
    [a.here, a.keep, a.going, a.dy, a.vy, a.aim, a.wait, a.form] = [true, false, "up", l.h + 5, 0, 0, wait, 1];
  }
  private back(a: Actor): void {
    const l = this.stage.letters[a.look];
    [a.x, a.floor] = [l.x, this.stage.floors[l.line]];
  }

  /** By itself, soon after opening: the whole trick once, small. */
  show(): void {
    if (this.grip || this.busy || this.great) return;
    const s = this.stage;
    const a = this.actors[this.actors.length - 1];
    const l = s.letters[a.look];
    this.busy = true;
    this.take(a);
    const beside = l.x + l.w + s.cap * 1.5 < farAt(s, l.y);
    const x = beside ? l.x + l.w + s.cap * 0.85 : l.x - s.cap * 0.75;
    const y = l.y - s.cap * (beside ? 0.62 : 0.3);
    this.carry(this.small, [{ u: s.hooks[0].u, x: x - s.cap * 0.1, y, z: 46 }, { u: s.hooks[1].u, x: x + s.cap * 0.2, y: y - s.cap * 0.05, z: 52 }], 0.55, s.cap * 0.2);
    this.at(1.15, () => this.lift(a));
    this.at(1.95, () => this.home(0.6, s.cap * 0.35));
    this.at(2.6, () => (this.busy = false));
  }

  /** A breath of air. */
  breathe(): void {
    if (this.great) return;
    this.gust = this.t;
    this.gustX = this.rng() < 0.5 ? -1 : 1;
  }

  private next(): number {
    const n = this.go;
    this.go = (this.go + 1) % 3;
    return n;
  }

  /** The visitor points at a letter: the silk does it there. */
  private trick(a: Actor): void {
    const s = this.stage;
    const n = this.next();
    if (n === 2) return this.all();
    this.clear();
    this.busy = true;
    const l = s.letters[a.look];
    const there = this.silk === this.small && this.covered(a) > 0.96;
    const wait = there ? 0.02 : 0.74;
    if (!there) this.carry(this.small, this.over(a), 0.42, s.cap * 0.9);
    this.at(wait, () => {
      this.take(a);
      const x = Math.min(a.x + l.w * 0.5 + s.cap * 1.5, farAt(s, l.y - s.cap) - s.cap * 0.5);
      const y = Math.max(s.phone ? 40 : 84, l.y - s.cap * 0.95);
      const [p, q] = this.over(a);
      this.carry(this.small, [{ u: p.u, x: x - s.cap * 0.22, y: y + s.cap * 0.1, z: 60 }, { u: q.u, x: x + s.cap * 0.22, y, z: 66 }], 0.36, s.cap * 0.15);
      if (n === 1) this.send(a, 0.2);
    });
    this.at(wait + 0.62, () => this.home(0.62, s.cap * 0.3));
    this.at(wait + 1.3, () => (this.busy = false));
  }

  /** The letter that went away comes up somewhere else, looks round, goes down again and comes home. */
  private send(a: Actor, delay: number): void {
    const { away } = this.stage;
    a.sent = true;
    this.at(delay, () => {
      [a.x, a.floor] = [away.x, away.floor];
      this.lift(a);
    });
    this.at(delay + 0.85, () => ([a.going, a.vy, a.wait] = ["down", 0, 0]));
    this.at(delay + 1.12, () => {
      a.sent = false;
      this.back(a);
      this.lift(a);
    });
  }

  /** The third go. */
  private all(): void {
    const s = this.stage;
    const { cap, floors, phone } = s;
    const [upper, foot] = floors;
    this.clear();
    this.drop();
    this.great = this.busy = true;
    const big = s.letters.slice(SMALL);
    const left = big[0].x;
    const right = big[big.length - 1].x + big[big.length - 1].w;
    const top = upper - cap * 0.5 - s.stack - cap * 0.05;
    const chin = s.photo.top + s.photo.height * CHIN + 2;
    // Where the picture is above the title the sheet stays under the chins.
    const roof = (x: number) => (x > farAt(s, top) - 12 ? Math.max(top, chin) : top);
    const fist = { x: phone || s.width < 960 ? left + (right - left) * 0.24 : (left + right) / 2, y: top + cap * 0.35 };
    for (const a of this.actors) {
      if (a.look >= SMALL) this.back(a);
    }
    const letters = this.actors.slice();
    this.carry(this.small, [{ u: s.hooks[0].u, ...fist, z: 60 }, { u: s.hooks[1].u, x: fist.x + 8, y: fist.y, z: 60 }], 0.36, 0);
    this.shrink = { cloth: this.small, from: this.t + 0.08, time: 0.3, a: 1, b: 0.1 };
    this.at(0.38, () => {
      const w = right - left + cap * 0.75;
      const sheet = (this.large ??= new Sheet(58, 22, w * 1.1, foot - top + cap * 0.18));
      const r = cap * 0.13;
      sheet.lay((u, v) => [fist.x + (u - 0.5) * r * 2 + Math.sin(v * 40) * r * 0.5, fist.y + (v - 0.5) * r * 2, 60 + Math.sin(u * 60 + v * 9) * r]);
      [sheet.size, sheet.push] = [1, 0.02];
      this.opening = this.t;
      this.silk = sheet;
      this.carry(sheet, [0, 0.25, 0.5, 0.75, 1].map((u) => ({ u, x: left - cap * 0.37 + w * u, y: roof(left - cap * 0.37 + w * u), z: this.shapes.deep + 16 })), 0.5, 0);
    });
    this.at(1.0, () => (this.weight = 2.6));
    this.at(1.85, () => {
      for (const a of letters) [a.here, a.keep, a.going, a.dy] = [false, false, "still", 0];
    });
    this.at(1.93, () => {
      this.falling = true;
      this.hands = [];
    });
    this.at(2.42, () => {
      const sheet = this.silk;
      const w = right - left + cap * 0.75;
      this.weight = 1;
      this.carry(sheet, [0, 0.25, 0.5, 0.75, 1].map((u) => ({ u, x: left - cap * 0.37 + w * u, y: roof(left - cap * 0.37 + w * u), z: this.shapes.deep + 22 })), 0.42, 0);
    });
    this.at(2.84, () => {
      for (const a of letters) [a.here, a.form, a.aim, a.dy, a.vy] = [true, 0, 0, a.look < SMALL ? -s.stack : 0, 0];
      for (let i = SMALL; i < s.letters.length; i++) this.actors.push({ ...actorOf(s.letters[i], i, foot), dy: -s.stack, form: 0 });
    });
    this.at(3.05, () => {
      const out = s.away.floor === foot ? { x: right + cap * 1.1, y: top + cap * 0.7 } : fist;
      this.carry(this.silk, [0, 0.25, 0.5, 0.75, 1].map((u) => ({ u, x: out.x + u * 14, y: out.y, z: 60 + u * 6 })), 0.46, cap * 0.25);
      this.shrink = { cloth: this.silk, from: this.t + 0.14, time: 0.36, a: 1, b: 0.06 };
    });
    this.at(3.56, () => (this.shown = this.falling = false));
    this.at(4.15, () => {
      letters.forEach((a) => {
        const i = a.look - SMALL;
        if (i >= 0) [a.going, a.vy, a.wait] = ["down", 0, i * 0.028];
        else [a.going, a.vy, a.wait] = ["drop", 0, 0.3 + a.look * 0.03];
      });
      this.actors.slice(letters.length).forEach((a, i) => ([a.going, a.vy, a.wait, a.aim] = ["drop", 0, 0.17 + i * 0.03, 0]));
    });
    this.at(4.95, () => {
      // The one that fell stands in the other's place now.
      this.actors.length = letters.length;
      for (const a of letters) Object.assign(a, { here: true, keep: false, going: "still", dy: 0, vy: 0, form: 1, aim: 0 });
      const [a, b] = s.hooks;
      const mid = (a.x + b.x) / 2;
      const high = Math.max(phone ? chin : 40, a.y - cap * 2.4);
      this.silk = this.small;
      this.small.push = 0.2;
      this.small.lay((u, v) => [mid + (u - 0.5) * 14, high + v * 14, 60 + Math.sin(u * 50) * 6]);
      this.shrink = { cloth: this.small, from: this.t, time: 0.34, a: 0.12, b: 1 };
      this.shown = true;
      this.home(0.52, 0);
    });
    this.at(5.5, () => {
      this.great = false;
      this.small.push = 1;
    });
    this.at(5.9, () => (this.busy = false));
  }
  private shrink: { cloth: Sheet; from: number; time: number; a: number; b: number } | null = null;
  private opening = -9;

  /** Free of its hooks the silk opens under the hand into a square that hides a whole letter. */
  private present(g: { gx: number; gy: number; open: number }, dt: number, mine: Hold): Hold[] {
    const { cap, silk } = this.stage;
    const c = this.silk;
    if (!g.open) {
      this.apart = SPREAD.map((p) => {
        const k = c.node(p.u, 0) * 4;
        return [c.p[k] - g.gx, c.p[k + 1] - g.gy, c.p[k + 2]] as const;
      });
    }
    g.open = Math.min(1, g.open + dt * 3.4);
    const e = smoothstep(0, 1, g.open);
    const k = Math.min(1, silk.h / (cap * 1.6));
    const out: Hold[] = SPREAD.map((p, i) => ({
      node: c.node(p.u, 0),
      x: g.gx + lerp(this.apart[i][0], p.x * cap, e),
      y: g.gy + lerp(this.apart[i][1], p.y * cap * k, e),
      z: lerp(this.apart[i][2], this.shapes.deep + 24, e),
      wide: 2,
    }));
    return e < 0.45 ? [...out, mine] : out;
  }
  private apart: (readonly [number, number, number])[] = [];

  /** Marks where the silk is, on a coarse grid over the title. */
  private mark(): void {
    const { cap, floors, letters } = this.stage;
    const cell = cap / 7;
    const g = this.grid;
    [g.x, g.y, g.k] = [letters[0].x - cap * 0.2, floors[0] - cap * 0.6, 1 / cell];
    g.cols = Math.min(GRID, Math.ceil((letters[letters.length - 1].x + cap * 3 - g.x) / cell));
    g.on.fill(0);
    if (!this.shown) return;
    const p = this.silk.p;
    for (let k = 0; k < p.length; k += 4) {
      const i = Math.floor((p[k] - g.x) * g.k);
      const j = Math.floor((p[k + 1] - g.y) * g.k);
      if (i >= 0 && j >= 0 && i < g.cols && j < 16) g.on[j * GRID + i] = 1;
    }
  }
  private marked = -2;
  private markedOn: Sheet | null = null;
  private readonly grid = { x: 0, y: 0, k: 1, cols: 1, on: new Uint8Array(GRID * 16) };
  /** How much of a letter lies under the silk, 0..1. */
  private covered(a: Actor): number {
    const { cap, floors, letters } = this.stage;
    const l = letters[a.look];
    const g = this.grid;
    const y0 = a.floor - (floors[l.line] - l.y);
    const [i0, i1] = [Math.round((a.x - g.x) * g.k), Math.round((a.x + l.w - g.x) * g.k)];
    const [j0, j1] = [Math.round((y0 + cap * 0.04 - g.y) * g.k), Math.round((y0 + l.h * 0.97 - g.y) * g.k)];
    let n = 0;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) n += g.on[j * GRID + i];
    return n / Math.max(1, (j1 - j0) * (i1 - i0));
  }

  /** Letters under the silk: taken, given back, missed. */
  private watch(dt: number): void {
    const magic = !!this.grip && this.grip.soft > 0.5;
    let gone: Actor[] = [];
    // The sheet is only seen now and then: the letters under it are counted anew when it was, or when one moved.
    const look = this.shown ? this.silk.looks : -1;
    const fresh = !this.great && (look !== this.marked || this.markedOn !== this.silk);
    if (fresh) {
      [this.marked, this.markedOn] = [look, this.silk];
      this.mark();
    }
    for (const a of this.actors) {
      if (!this.great && (fresh || a.seenAt !== a.x + a.floor * 8192)) {
        a.seenAt = a.x + a.floor * 8192;
        a.part = this.shown ? this.covered(a) : 0;
      }
      const part = this.great ? 0 : a.part;
      const under = part > (magic ? 0.92 : 0.96);
      if (!this.great) {
        if (under && !a.under) {
          a.since = this.t;
          if (magic && a.going === "still") {
            if (a.here) this.take(a);
            else [a.here, a.keep] = [true, false];
          }
        }
        if (!under && a.under) a.since = this.t;
        if (part < 0.74) a.keep = false;
        if (!a.here && !a.keep && !a.sent) {
          if (under && !magic && this.t - a.since > 0.4) a.here = true;
          else if (part < 0.5) gone.push(a);
        }
      }
      a.under = under;
      const goal = a.here || a.keep ? 1 : 0;
      a.form += (goal - a.form) * Math.min(1, dt * (goal ? 9 : 20));
      if (Math.abs(goal - a.form) < 0.01) a.form = goal;
    }
    gone = gone.sort((p, q) => p.since - q.since);
    gone.forEach((a, i) => {
      if (this.t - a.since > AWAY || i < gone.length - MOST_AWAY) this.lift(a);
    });
  }

  step(dt: number): void {
    this.t += dt;
    if (this.script.some((s) => s.at <= this.t)) {
      const due = this.script.filter((s) => s.at <= this.t);
      this.script = this.script.filter((s) => s.at > this.t);
      for (const d of due.sort((a, b) => a.at - b.at)) d.run();
    }
    if (this.shrink) {
      const { cloth, from, time, a, b } = this.shrink;
      const p = smoothstep(0, 1, (this.t - from) / time);
      cloth.size = a + (b - a) * p;
      if (cloth === this.small) cloth.push = 0.15 + 0.85 * smoothstep(0.5, 1, cloth.size);
      if (p >= 1) this.shrink = null;
    }
    if (this.great && this.silk !== this.small) this.silk.push = 0.02 + 0.98 * smoothstep(0.1, 0.62, this.t - this.opening);
    this.place(0);
    let holds: Hold[] = this.hands;
    if (this.grip) {
      const g = this.grip;
      g.soft = Math.min(1, g.soft + dt * 5);
      const k = 1 - Math.exp(-dt * (12 + 26 * g.soft));
      const x = Math.min(g.x, farAt(this.stage, g.y) - this.stage.cap * 0.35);
      g.gx += (x - g.gx) * k;
      g.gy += (this.below(g.gx, g.y) - g.gy) * k;
      // The hooks give way when the sheet is pulled tight.
      const away = this.pressed ? Math.hypot(g.x - this.pressed.x, g.y - this.pressed.y) : 0;
      if (this.hands.length && away > 12) {
        const tight = this.hands.map((h) => this.silk.strain(h.node));
        const most = tight.indexOf(Math.max(...tight));
        if (tight[most] > 1.03 || away > this.stage.cap * 0.55) this.hands.splice(most, 1);
      }
      const mine = { node: g.node, x: g.gx, y: g.gy, z: this.shapes.deep + 30 * g.soft + 6, wide: 2 };
      if (this.hands.length || (g.soft < 0.75 && !g.open)) holds = [...this.hands.filter((h) => h.node !== g.node), mine];
      else holds = this.present(g, dt, mine);
    }
    this.watch(dt);
    let moving = false;
    for (const a of this.actors) moving = moveActor(a, this.stage.letters[a.look].h, this.stage.cap, dt) || moving;
    this.near += ((this.lampOn ? 1 : 0) - this.near) * Math.min(1, dt * 5);
    this.lamp.on = this.near;
    const alone = !this.grip && !this.busy && !this.great;
    if (!alone || moving || this.t - this.gust < 1.6) this.stirred = this.t;
    const calm = Math.max(0, this.t - this.stirred - 0.5);
    this.ease = 1 - smoothstep(0.7, 1.7, calm);
    this.now = null;
    if (this.shown) {
      this.silk.hold(holds);
      this.now = this.air(1.1 + Math.min(9, calm * 6));
    }
  }
  get lively(): boolean {
    return this.ease > 0 || (this.near > 0.02 && this.near < 0.98);
  }

  private lampOn = false;
  /** The hand passes: the silk feels the air of it. Returns whether that is worth a frame. */
  hover(x: number, y: number, vx: number, vy: number): boolean {
    [this.lamp.x, this.lamp.y] = [x, y];
    if (this.grip) return true;
    const close = !this.great && this.on(x, y, 46);
    const was = this.lampOn;
    this.lampOn = close;
    if (close) {
      const k = clamp(Math.hypot(vx, vy) / 900, 0, 1);
      if (k > 0.03) {
        this.stirred = this.t;
        this.silk.puff(x, y, this.stage.cap * 0.42, clamp(vx, -900, 900) * 0.1, clamp(vy, -900, 900) * 0.07, 40 * k);
      }
    }
    return close || was;
  }

  /** Whether the silk is at a place. */
  on(x: number, y: number, reach = 12): boolean {
    return this.shown && this.silk.near(x, y, reach);
  }
  letterAt(x: number, y: number): Actor | null {
    const { letters, cap, floors } = this.stage;
    for (const a of this.actors) {
      const l = letters[a.look];
      const top = a.floor - (floors[l.line] - l.y);
      if (x > a.x - cap * 0.07 && x < a.x + l.w + cap * 0.07 && y > top - cap * 0.12 && y < a.floor + cap * 0.12) return a;
    }
    return null;
  }

  press(x: number, y: number): void {
    this.pressed = { x, y };
    [this.taken, this.lost] = [0, null];
    if (this.great) return;
    if (this.on(x, y, 20)) this.seize(x, y, this.silk.nearest(x, y).node);
  }
  private seize(x: number, y: number, node: number): void {
    this.clear();
    const c = this.silk;
    // Not by the very hem: two points in, so that there is something to hold.
    const i = clamp(node % c.nx, 2, c.nx - 3);
    const j = clamp(Math.floor(node / c.nx), 2, c.ny - 3);
    const k = j * c.nx + i;
    this.grip = { x, y, gx: c.p[k * 4], gy: c.p[k * 4 + 1], node: k, soft: 0, open: 0 };
  }
  drag(x: number, y: number): void {
    if (this.great || !this.pressed) return;
    if (!this.grip) {
      // An empty hand takes the silk where it meets it; one that began on a letter calls it.
      const far = Math.hypot(x - this.pressed.x, y - this.pressed.y);
      if (far < 10) return;
      if (this.on(x, y, 26)) this.seize(x, y, this.silk.nearest(x, y).node);
      else if (this.letterAt(this.pressed.x, this.pressed.y) || this.letterAt(x, y)) this.seize(x, y, this.silk.node(0.45, 0.14));
      else return;
      if (this.grip) (this.grip as { soft: number }).soft = 0.55;
      this.hands = [];
    }
    if (this.grip) [this.grip.x, this.grip.y] = [x, y];
  }
  release(vx = 0, vy = 0): void {
    const g = this.grip;
    const pulled = this.pressed && g ? Math.hypot(g.x - this.pressed.x, g.y - this.pressed.y) : 0;
    this.pressed = null;
    if (!g || this.great) return;
    this.drop();
    if (pulled < 10) return void this.home(0.2);
    this.silk.puff(g.gx, g.gy, this.stage.cap, clamp(vx, -1400, 1400) * 0.16, clamp(vy, -1400, 1400) * 0.16, 30);
    this.busy = true;
    const missed = this.lost;
    const n = this.taken ? this.next() : -1;
    if (n === 2) return void this.at(0.3, () => this.all());
    if (n === 1 && missed && !missed.here) this.send(missed, 0.15);
    this.at(0.16, () => this.home(0.62, this.stage.cap * 0.45));
    this.at(0.95, () => (this.busy = false));
  }
  private drop(): void {
    this.grip = null;
    this.hands = [];
  }

  click(x: number, y: number): boolean {
    if (this.great) return true;
    const a = this.letterAt(x, y);
    if (this.on(x, y, 14)) {
      const last = this.actors[this.actors.length - 1];
      this.trick(a && this.covered(a) > 0.96 ? a : last);
      return true;
    }
    if (a) {
      this.trick(a);
      return true;
    }
    return false;
  }
}
