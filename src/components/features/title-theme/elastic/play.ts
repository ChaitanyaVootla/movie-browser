/** What happens to the title: hands, pokes, seeds from the trees, letters that hop, come off and fly home. Pure. */
import { between, type Rng } from "../kit";
import { BAND_LASTS, BACK, HOLD, LANDS, poseAt, type Pose, type Room } from "./band";
import { Body, RUBBER, STEP, type Grab } from "./body";
import { grabAt, pinX, type Letter, type Pin } from "./letters";
import { DROP, DustCloud, fly, SEED, SPLASH, type Seed } from "./motes";

/** The hand's way against the rubber's: every further unit gives less. */
const LONGEST = 78;
const given = (far: number): number => LONGEST * (1 - Math.exp(-far / LONGEST));
/**
 * So far a letter can be pulled out of its shape: its feet hop, then they come off, long before it is a thread. What
 * is held low has little rubber to give, so it moves sooner.
 */
const hopAt = (held: number): number => Math.min(40, 9 + held * 0.5);
const offAt = (l: Letter, held: number): number => given(Math.min(64 - l.top, 10 + held * 1.72));
const HOPS = 3;
/** Pulled sideways it sags between the ground and the hand: far more than its own weight, for the eye. */
const HANG = 100000;
/** And so does one that is carried: its ends droop, and trail behind the hand. */
const DROOP = 26000;
const TRAIL = 160;
/** The ring of a poke, units per second. */
export const RING = 760;

type State = "stands" | "hops" | "flies";
interface Way {
  state: State;
  t: number;
  long: number;
  from: number;
  to: number;
  high: number;
  hops: number;
}
interface Kick {
  k: number;
  at: number;
  kind: "wave" | "squash" | "jump";
  dir: number;
  force: number;
}
export interface Ring {
  x: number;
  y: number;
  t: number;
  force: number;
}
interface Hand {
  k: number;
  /** Where it took hold, where that point is at rest, and where the hand is. */
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** How fast it goes, smoothed. */
  vx: number;
  vy: number;
  grab: Grab | null;
}
export interface Stroke {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export class Play {
  readonly bodies: Body[];
  readonly poses: Pose[];
  readonly dust: DustCloud;
  readonly seeds: Seed[] = [];
  readonly rings: Ring[] = [];
  /** The letter that is drawn last, in front of the others. */
  front = -1;
  /** Seconds of the third go; -1 when it is not on. */
  band = -1;
  go = 0;
  private readonly ways: Way[];
  private readonly wide: number;
  private kicks: Kick[] = [];
  private hand: Hand | null = null;
  private fell = 0;
  private was: Pose[];

  constructor(private readonly letters: readonly Letter[], private room: Room, private readonly every: number, tough: number, private readonly rng: Rng) {
    // The tall ones and one that stands on a point are tougher, or they would hang over their neighbours.
    this.bodies = letters.map((l) => {
      const slender = sole(l) < 8;
      return new Body(l.lattice, { ...RUBBER, tough: RUBBER.tough * tough * (-l.top / 72) ** 1.5 * (slender ? 2 : 1), rounds: slender ? 5 : 2 });
    });
    this.wide = Math.max(...letters.map((l) => l.right));
    this.poses = letters.map((l) => ({ s: 1, x: (l.left + l.right) / 2, y: 0 }));
    this.was = this.poses.map((p) => ({ ...p }));
    this.ways = letters.map(() => ({ state: "stands", t: 0, long: 1, from: 0, to: 0, high: 0, hops: 0 }));
    this.dust = new DustCloud(rng);
  }
  setRoom(room: Room): void {
    this.room = room;
  }

  get lively(): boolean {
    return this.band >= 0 || this.hand !== null || this.seeds.length > 0 || this.dust.all.length > 0 || this.rings.length > 0 || this.kicks.length > 0 || this.bodies.some((b) => b.awake);
  }

  /** Which letter is under a point, with a little room round it; -1 for none. */
  letterAt(x: number, y: number, room = 9): number {
    if (this.band >= 0 || y > 8) return -1;
    let [best, near] = [-1, room];
    this.letters.forEach((l, k) => {
      const b = this.bodies[k];
      if (!b.awake && (x < l.left - room || x > l.right + room || y < l.top - room)) return;
      for (let i = 0; i < b.n; i++) {
        const d = Math.hypot(b.x[i] - x, b.y[i] - y) - 5;
        if (d < near) [best, near] = [k, d];
      }
    });
    return best;
  }
  /** Whether a point is on the title as a whole. */
  over = (x: number, y: number): boolean => x > -8 && x < this.wide + 8 && y < 14 && y > -this.high(x) - 12;
  private high = (x: number): number => Math.max(...this.letters.filter((l) => x > l.left - 14 && x < l.right + 14).map((l) => -l.top), 40);

  press(x: number, y: number): boolean {
    const k = this.letterAt(x, y);
    if (k < 0 || this.ways[k].state === "flies") return false;
    this.hand = { k, x0: x, y0: y, x, y, vx: 0, vy: 0, grab: null };
    return true;
  }
  drag(x: number, y: number): void {
    if (this.hand) [this.hand.x, this.hand.y] = [x, y];
  }
  release(): void {
    const h = this.hand;
    this.hand = null;
    if (!h) return;
    const b = this.bodies[h.k];
    const w = this.ways[h.k];
    const far = Math.hypot(h.x - h.x0, h.y - h.y0);
    b.hold(null);
    if (w.state === "flies") w.t = 0;
    if (far < 6 || w.state === "flies") return;
    this.dustAt(h.k, Math.min(1, far / 120));
    if (Math.abs(b.footX) > 0.5) this.hop(h.k, 0, 9, 0.2);
  }

  /** The hand goes over the title: what it touches is pushed along and swings back. */
  touch(s: Stroke): void {
    if (this.hand || this.band >= 0 || s.y > 10) return;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 30) return;
    const push = Math.min(speed, 900) / speed;
    this.letters.forEach((l, k) => {
      if (this.ways[k].state === "flies" || s.x < l.left - 34 || s.x > l.right + 34 || s.y < l.top - 26) return;
      const b = this.bodies[k];
      for (let i = 0; i < b.n; i++) {
        const d = Math.hypot(b.x[i] - s.x, b.y[i] - s.y);
        if (d > 30) continue;
        const f = (1 - d / 30) ** 2 * push * 0.6;
        b.vx[i] += (s.vx * 1.1 - b.vx[i]) * f * (Math.abs(b.vx[i]) < Math.abs(s.vx) ? 1 : 0);
        b.vy[i] += s.vy * f * 0.25;
        b.awake = true;
      }
    });
  }

  /** A click: a dent that runs through the word, a jump that runs through it, the band. */
  poke(x: number, y: number): boolean {
    if (!this.over(x, y)) return false;
    if (this.band >= 0) return true;
    this.go = (this.go % 3) + 1;
    if (this.go === 3) this.draw();
    else if (this.go === 2) this.jump(x);
    else this.dent(x, y);
    return true;
  }
  private dent(x: number, y: number): void {
    if (this.rings.length > 2) this.rings.shift();
    this.rings.push({ x, y, t: 0, force: 1 });
    this.letters.forEach((l, k) => {
      const mid = (l.left + l.right) / 2;
      const far = Math.abs(mid - x);
      const own = x > l.left - 3 && x < l.right + 3;
      this.kicks.push({ k, at: far / RING, kind: own ? "squash" : "wave", dir: Math.sign(mid - x) || 1, force: own ? 1 : 1 / (1 + far / 420) });
    });
  }
  jump(x: number): void {
    this.letters.forEach((l, k) => {
      const far = Math.abs((l.left + l.right) / 2 - x);
      this.kicks.push({ k, at: far / 520, kind: "squash", dir: 0, force: 1.15 });
      this.kicks.push({ k, at: far / 520 + 0.11, kind: "jump", dir: 0, force: 1 / (1 + far / 900) });
    });
  }
  /** The third go. It cannot start again while it is on, nor soon after. */
  draw(): void {
    if (this.band >= 0) return;
    this.hand = null;
    this.kicks = [];
    this.band = 0;
    this.bodies.forEach((b, k) => {
      b.hold(null);
      b.awake = true;
      if (this.ways[k].state === "flies") this.land(k);
    });
  }

  /** Something comes down from the trees on to a letter. */
  drop(top: number, k = -1, kind = this.fell++ % 3 === 1 ? DROP : SEED): void {
    let aim = k;
    // Not on a letter that is busy.
    for (let i = 0; aim < 0 && i < 8; i++) {
      const c = Math.floor(this.rng() * this.letters.length);
      if (!this.bodies[c].awake || i === 7) aim = c;
    }
    const l = this.letters[aim];
    const columns = Array.from(l.crown.keys()).filter((i) => l.crown[i] < l.top * 0.8 && i > 3 && i < l.crown.length - 3);
    const i = columns[Math.floor(this.rng() * columns.length)] ?? 4;
    this.seeds.push({
      kind, x: l.left + i, y: top, vx: between(this.rng, -9, 9), vy: 240, r: kind === DROP ? between(this.rng, 5.2, 6.2) : between(this.rng, 6, 7.4),
      turn: this.rng() * 6, spin: between(this.rng, -5, 5), floor: between(this.rng, 7, 15), aim, still: 0, gone: false,
    });
  }

  private dustAt(k: number, force: number, drift = 0): void {
    const [l, b, p] = [this.letters[k], this.bodies[k], this.poses[k]];
    const mid = (l.left + l.right) / 2;
    for (const [a, z] of l.soles) this.dust.puff(p.x + (a - mid) * p.s + b.footX, p.x + (z - mid) * p.s + b.footX, p.y, force, drift);
  }
  private hop(k: number, to: number, high: number, long: number): void {
    const w = this.ways[k];
    Object.assign(w, { state: "hops", t: 0, long, from: this.bodies[k].footX, to, high });
    this.bodies[k].awake = true;
  }
  private land(k: number): void {
    const b = this.bodies[k];
    let [sum, n] = [0, 0];
    for (const i of b.at.feet) [sum, n] = [sum + b.x[i] - b.at.x[i], n + 1];
    b.footX = sum / (n || 1);
    b.footY = 0;
    b.stand(true);
    this.hop(k, 0, 0, 0.09);
    this.ways[k].hops = 0;
  }

  step(dt: number): void {
    const n = Math.min(6, Math.max(1, Math.round(dt / STEP)));
    for (let i = 0; i < n; i++) this.tick(STEP);
    this.dust.step(dt);
    for (const r of this.rings) r.t += dt;
    if (this.rings[0]?.t > 1.1) this.rings.shift();
    this.bodies.forEach((b, k) => {
      if (!b.awake) return;
      b.thin();
      b.bend();
      const { off, speed } = b.unrest();
      if (off < 0.2 && speed < 6 && this.ways[k].state === "stands" && this.hand?.k !== k && this.band < 0) {
        b.rest();
        if (this.front === k) this.front = -1;
      }
    });
  }

  private tick(h: number): void {
    this.handGoes();
    this.kicksGo(h);
    if (this.band >= 0) this.bandGoes(h);
    else for (let k = 0; k + 1 < this.letters.length; k++) if (this.bodies[k].awake || this.bodies[k + 1].awake) this.meet(k);
    this.seedsGo(h);
    this.bodies.forEach((b, k) => {
      if (!b.awake) return;
      if (this.ways[k].state === "flies") this.flight(k, h);
      else {
        if (this.ways[k].state === "hops") this.hopGoes(k, h);
        if (this.band < 0) b.step(0, this.hand?.k === k ? HANG * Math.min(1, Math.abs(this.hand.x - this.hand.x0) / 90) : 0);
      }
    });
  }

  private handGoes(): void {
    const hand = this.hand;
    if (!hand) return;
    const { k } = hand;
    const [b, w, l] = [this.bodies[k], this.ways[k], this.letters[k]];
    const [dx, dy] = [hand.x - hand.x0, hand.y - hand.y0];
    const far = Math.hypot(dx, dy);
    if (far < 3 && !hand.grab) return;
    if (!hand.grab) {
      b.hold((hand.grab = grabAt(l.lattice, b.x, b.y, hand.x0, hand.y0)));
      this.front = k;
    }
    const g = hand.grab;
    const give = given(far) / (far || 1);
    // The ground and the four in the picture are in the way of the hand, not of the rubber.
    const [wasX, wasY] = [g.x, g.y];
    [g.x, g.y] = [Math.max(this.room.left, Math.min(this.room.right - 6, hand.x0 + dx * give)), Math.min(-5, hand.y0 + dy * give)];
    hand.vx += ((g.x - wasX) / STEP - hand.vx) * 0.12;
    hand.vy += ((g.y - wasY) / STEP - hand.vy) * 0.12;
    b.awake = true;
    const long = Math.hypot(g.x - hand.x0 - b.footX, g.y - hand.y0);
    if (w.state === "stands" && long > offAt(l, -g.oy)) {
      w.state = "flies";
      w.t = 0;
      b.stand(false);
      this.dustAt(k, 1);
    } else if (w.state === "stands" && w.hops < HOPS && Math.abs(g.x - hand.x0 - b.footX) > hopAt(-g.oy) + w.hops * 10) {
      w.hops++;
      this.hop(k, b.footX + Math.sign(dx) * between(this.rng, 6, 10), 5, 0.1);
    }
  }
  private kicksGo(h: number): void {
    if (!this.kicks.length) return;
    for (const c of this.kicks) {
      c.at -= h;
      if (c.at > 0) continue;
      const [b, l] = [this.bodies[c.k], this.letters[c.k]];
      if (this.ways[c.k].state === "flies") continue;
      b.awake = true;
      if (c.kind === "jump") {
        this.hop(c.k, 0, 30 * c.force, 0.34);
        this.dustAt(c.k, 0.45 * c.force);
        continue;
      }
      if (c.dir === 0) {
        this.squash(c.k, 640 * c.force);
        continue;
      }
      const ring = this.rings[this.rings.length - 1];
      for (let i = 0; i < b.n; i++) {
        const high = b.at.y[i] / l.top;
        if (c.kind === "wave") {
          b.vx[i] += c.dir * 420 * c.force * high;
          b.vy[i] -= 110 * c.force * high;
        } else if (ring) {
          // Under the finger the rubber gives way to all sides.
          const [dx, dy] = [b.at.x[i] - ring.x, b.at.y[i] - ring.y];
          const d = Math.hypot(dx, dy) || 1;
          const f = 520 * Math.exp(-((d / 26) ** 2));
          b.vx[i] += (dx / d) * f + c.dir * 90 * high;
          b.vy[i] += (dy / d) * f;
        }
      }
    }
    this.kicks = this.kicks.filter((c) => c.at > 0);
  }

  private hopGoes(k: number, h: number): void {
    const [b, w] = [this.bodies[k], this.ways[k]];
    w.t += h;
    const u = Math.min(1, w.t / w.long);
    b.footX = w.from + (w.to - w.from) * u * u * (3 - 2 * u);
    b.footY = -w.high * 4 * u * (1 - u);
    if (u < 1) return;
    w.state = "stands";
    if (w.high < 4) return;
    this.dustAt(k, Math.min(1, w.high / 26));
    if (w.high > 15) this.squash(k, w.high * 17);
  }

  /** Off its feet: it turns upright by itself, comes down in an arc and is pulled into its gap. */
  private flight(k: number, h: number): void {
    const [b, w] = [this.bodies[k], this.ways[k]];
    w.t += h;
    const at = b.at;
    let [cx, cy, rx, ry, ux, uy] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < b.n; i++) {
      const m = b.mass[i] / b.totalMass;
      cx += m * b.x[i];
      cy += m * b.y[i];
      rx += m * at.x[i];
      ry += m * at.y[i];
      ux += m * b.vx[i];
      uy += m * b.vy[i];
    }
    let [co, si, spin, turn] = [0, 0, 0, 0];
    for (let i = 0; i < b.n; i++) {
      const [px, py, qx, qy] = [b.x[i] - cx, b.y[i] - cy, at.x[i] - rx, at.y[i] - ry];
      co += b.mass[i] * (px * qx + py * qy);
      si += b.mass[i] * (py * qx - px * qy);
      spin += b.mass[i] * (px * px + py * py);
      turn += b.mass[i] * (px * (b.vy[i] - uy) - py * (b.vx[i] - ux));
    }
    const lean = Math.atan2(si, co);
    const hand = this.hand?.k === k ? this.hand : null;
    const loose = !hand;
    const home = cx - rx;
    // Fast enough to fly, never so fast that it leaves its part of the page.
    const slow = loose ? Math.max(0, Math.hypot(ux, uy) - 620) * 0.2 : 0;
    const speed = Math.hypot(ux, uy) || 1;
    const twist = loose ? -170 * lean - 20 * (turn / (spin || 1)) : 0;
    const ax = loose ? -62 * home - 10 * ux : 0;
    for (let i = 0; i < b.n; i++) {
      b.vx[i] -= (ux / speed) * slow + (b.y[i] - cy) * twist * h;
      b.vy[i] -= (uy / speed) * slow - (b.x[i] - cx) * twist * h;
    }
    const over = Math.max(0, this.room.deep > 0 ? -(cy - ry) - 150 : 0);
    b.step(hand ? -hand.vx * TRAIL : ax, hand ? DROOP - hand.vy * TRAIL : 1700 + over * 60);
    let down = false;
    for (let i = 0; i < b.n; i++) {
      if (b.y[i] <= 0) continue;
      down = true;
      b.y[i] = 0;
      b.vy[i] *= -0.25;
      b.vx[i] *= 0.7;
    }
    if (loose && down && w.t > 0.26 && ((Math.abs(home) < 9 && Math.abs(lean) < 0.3) || w.t > 1.5)) {
      this.land(k);
      this.dustAt(k, 1);
      for (const n of [k - 1, k + 1]) this.shove(n, Math.sign(n - k), 150);
      this.squash(k, 420);
    }
  }
  /** Its top comes down at this speed. */
  private squash(k: number, speed: number): void {
    const b = this.bodies[k];
    for (let i = 0; i < b.n; i++) b.vy[i] += (speed * b.at.y[i]) / this.letters[k].top;
  }
  private shove(k: number, dir: number, speed: number): void {
    const b = this.bodies[k];
    if (!b || this.ways[k].state === "flies") return;
    for (let i = 0; i < b.n; i++) b.vx[i] += (dir * speed * b.at.y[i]) / this.letters[k].top;
    b.awake = true;
  }

  /** Two neighbours that touch push each other away, and so on down the word. */
  private meet(k: number): void {
    const [a, b, p, q] = [this.letters[k], this.letters[k + 1], this.bodies[k], this.bodies[k + 1]];
    if (this.ways[k].state === "flies" || this.ways[k + 1].state === "flies") return;
    const rows = Math.min(a.rights.length, b.lefts.length);
    let push = 0;
    for (let r = 0; r < rows; r++) {
      const [e, f] = [a.rights[r], b.lefts[r]];
      if (!e || !f) continue;
      const deep = pinX(e, p.x) - pinX(f, q.x) + 0.8;
      // What is pulled right across a neighbour passes in front of it.
      if (deep > 0 && deep < 13) push = Math.max(push, Math.min(deep, 3) * Math.min(1, (13 - deep) / 7));
    }
    if (push <= 0) return;
    lean(p, a.top, -push * 0.42);
    lean(q, b.top, push * 0.42);
    if (push > 0.2) p.awake = q.awake = true;
  }

  private seedsGo(h: number): void {
    for (const s of this.seeds) {
      if (s.aim >= 0) {
        const [l, b] = [this.letters[s.aim], this.bodies[s.aim]];
        const column = Math.max(0, Math.min(l.crown.length - 1, Math.round(s.x - l.left)));
        const top = l.crown[column];
        if (this.ways[s.aim].state === "flies" || this.band >= 0) s.aim = -1;
        else if (s.y + s.r >= top + (b.awake ? pinY(l.pin(l.left + column, top), b.y) - top : 0)) this.hit(s, l, b);
      }
      if (fly(s, h)) this.dust.puff(s.x - 3, s.x + 3, s.floor, s.kind === SEED ? 0.3 : 0.1);
    }
    for (let i = this.seeds.length - 1; i >= 0; i--) if (this.seeds[i].gone) this.seeds.splice(i, 1);
  }
  private hit(s: Seed, l: Letter, b: Body): void {
    const speed = s.vy;
    const side = s.x > (this.wide * 3) / 4 ? -1 : s.x < 60 ? 1 : this.rng() < 0.5 ? -1 : 1;
    b.awake = true;
    for (let i = 0; i < b.n; i++) {
      const d = Math.hypot(b.x[i] - s.x, b.y[i] - (s.y + s.r));
      const high = b.at.y[i] / l.top;
      b.vy[i] += speed * (1.9 * Math.exp(-((d / 12) ** 2)) + 0.55 * high);
      b.vx[i] -= side * speed * 0.42 * high * high;
    }
    s.aim = -1;
    if (s.kind === DROP) {
      s.gone = true;
      for (let i = 0; i < 9; i++) {
        this.seeds.push({
          kind: SPLASH, x: s.x + between(this.rng, -3, 3), y: s.y, vx: between(this.rng, -170, 170), vy: -between(this.rng, 70, 330), r: between(this.rng, 1, 2.3),
          turn: 0, spin: 0, floor: between(this.rng, 2, 14), aim: -1, still: 0, gone: false,
        });
      }
      return;
    }
    s.vy = -speed * 0.6;
    s.vx = side * between(this.rng, 85, 165);
    s.spin = side * between(this.rng, 9, 17);
  }

  private bandGoes(h: number): void {
    const t0 = this.band;
    const t = (this.band += h);
    if (t0 < BACK + HOLD && t >= BACK + HOLD) this.letters.forEach((_, k) => this.dustAt(k, 0.9));
    if (t0 < LANDS && t >= LANDS) {
      this.letters.forEach((l, k) => {
        this.dustAt(k, 1);
        this.squash(k, -l.top * 10);
      });
    }
    this.letters.forEach((l, k) => {
      const mid = (l.left + l.right) / 2;
      const [p, w, b] = [this.poses[k], this.was[k], this.bodies[k]];
      const [vx, vs] = [(p.x - w.x) / h, (p.s - w.s) / h];
      Object.assign(w, p);
      Object.assign(p, poseAt(t, mid, this.wide, this.room));
      const ax = ((p.x - w.x) / h - vx) / h;
      const as = ((p.s - w.s) / h - vs) / h;
      if (t < BACK && this.rng() < 0.05 * h * 120 * (1 - t / BACK)) this.dustAt(k, 0.12);
      // The rubber lags behind: drawn long on the way back, squat when it is flung, long again at the turn.
      const drawn = t < BACK + HOLD ? Math.min(1, t / BACK) : 0;
      const at = (x: number, most: number) => Math.max(-most, Math.min(most, x));
      if (this.ways[k].state !== "flies") b.step(0, 0, at(-ax * 0.0004, 5) - drawn * 5 * ((mid / this.wide) * 2 - 1), at(as * 6, 330) - drawn * 300);
    });
    if (t < BAND_LASTS) return;
    this.band = -1;
    this.letters.forEach((l, k) => Object.assign(this.poses[k], { s: 1, x: (l.left + l.right) / 2, y: 0 }));
    this.was = this.poses.map((p) => ({ ...p }));
  }

  /** Seconds until the next thing falls: soon after opening, then at uneven gaps. */
  gap(first: boolean): number {
    return first ? between(this.rng, 1.2, 1.8) : this.every * between(this.rng, 0.6, 1.5);
  }
}

const pinY = (p: Pin, y: ArrayLike<number>): number => pinX(p, y);
const sole = (l: Letter): number => l.soles.reduce((s, [a, z]) => s + z - a, 0);
/** Pushed by a neighbour a letter gives way as a whole, the higher the more. */
function lean(b: Body, top: number, by: number): void {
  for (let i = 0; i < b.n; i++) b.pushX[i] += (by * b.at.y[i]) / top;
}
