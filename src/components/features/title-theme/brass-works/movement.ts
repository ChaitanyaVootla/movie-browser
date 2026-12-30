/**
 * What the works do in time: they beat until the spring is spent, stand still, wind themselves and go on;
 * a hand can turn any wheel or wind the spring; a knock lets the train run free. Pure: time in ms comes in,
 * angles go out.
 */
import { clamp, createRng, lerp, smoothstep, stepSpring, type Spring } from "../kit";
import { BEAT, coilOf, drive, GEARING, LEVER_SWING, leverAt, newTrain, SPRING, TAU, TEETH, wheelAt, type Coil, type Wheel } from "./train";
import { R } from "./layout";

export type Mode = "beat" | "spent" | "wind" | "free" | "hand" | "coast";
/** What must be drawn: nothing, only the balance, or everything. */
export type Moved = 0 | 1 | 2;

/** The balance has the lever's fork in its hand only this near to its middle. */
const IN_FORK = (LEVER_SWING * R.fork) / R.roller;
const TOOTH = TAU / TEETH.ratchet;
const PER_BEAT = 0.0155;
const RUN = { up: 1300, end: 1420, top: 24 } as const;
const STROKES = 10;
const STROKE = { ms: 340, move: 225, teeth: 6 } as const;
const REST_MS = 8600;

/** Time from beat to beat (ms), without luck: slower as the spring gives out. */
export const beatMs = (wound: number): number => 1080 + 820 * (1 - clamp(wound / 0.7, 0, 1)) ** 2.2;
export const swingOf = (wound: number): number => 0.85 + 1.35 * Math.sqrt(clamp(wound, 0, 1));

interface Swing {
  at: number;
  ms: number;
  from: number;
  to: number;
  /** The wheel's half tooth it lets go; null when it is too weak to unlock. */
  lets: boolean;
}

export interface Listener {
  /** The lever fell: `hard` 0..1. */
  tick: (hard: number) => void;
  /** The free train was caught. */
  caught: () => void;
}

export class Movement {
  readonly train = newTrain();
  mode: Mode = "beat";
  /** 0 = run down, 1 = tight. */
  wound = 0.72;
  /** The barrel arbor and its ratchet wheel (radians, clockwise = winding = less). */
  ratchet = 0;
  balance = swingOf(0.72);
  lever = 1;
  /** 0..1: the lever stands clear of the wheel. */
  lifted = 0;
  /** Speed of the escape wheel, radians per second. */
  speed = 0;
  coil: Coil = coilOf(0.72);
  coilOld = 0.72;
  /** Beats in a row, for luck. */
  private count = 0;
  /** The lock the wheel stands on: its angle is this many half teeth. */
  private lock = 0;
  private swing: Swing | null = null;
  private next = 0;
  private since = 0;
  private way: 1 | -1 = 1;
  private stroke = 0;
  private settle: Spring = { x: 0, v: 0 };
  private held: Wheel | null = null;
  private want = 0;
  private windFrom = 0;
  private windTo = 0;
  private rnd = createRng(84958);

  constructor(private on: Listener) {}

  start(now: number): void {
    this.next = now + 700;
  }

  /** When it wants to be asked again if nothing is moving (ms from now). */
  waits(now: number): number {
    return Math.max(8, this.next - now);
  }

  /** Was held still for a while: goes on from here. */
  resume(now: number): void {
    if (this.mode !== "beat") return;
    this.swing = null;
    this.next = now + 450;
  }

  /** The train is let go and runs, forwards or back. False when it is running already. */
  knock(now: number, way: 1 | -1): boolean {
    if (this.mode === "free") return false;
    this.mode = "free";
    this.way = way;
    this.since = now;
    this.swing = null;
    this.speed = 0;
    return true;
  }

  grab(w: Wheel): void {
    this.mode = "hand";
    this.held = w;
    this.want = this.train[w];
    this.swing = null;
    this.speed = 0;
  }

  /** The hand has turned the held wheel by `turned` radians (anticlockwise). */
  pull(turned: number): void {
    if (!this.held) return;
    const g = GEARING[this.held];
    this.want += turned * g.way * g.per;
    // A heavy train does not wind up a debt that it would run off after the hand has stopped.
    const here = this.train[this.held];
    this.want = clamp(this.want, here - 22, here + 22);
  }

  release(): void {
    if (!this.held) return;
    this.held = null;
    this.mode = "coast";
    this.wound = Math.max(this.wound, 0.2);
  }

  /** Winds the spring by hand: clockwise turns it, the pawl holds against the rest. */
  windBy(turned: number): void {
    if (turned >= 0) return;
    const room = (1 - this.wound) * SPRING.wound * TAU;
    this.windTo = Math.min(this.windTo, this.ratchet) + Math.max(turned, -room);
    if (this.mode === "wind") this.mode = "spent";
  }

  step(now: number, dt: number): Moved {
    let moved: Moved = 0;
    if (this.windTo < this.ratchet - 1e-3 && this.mode !== "wind") {
      this.turnRatchet(Math.max(this.windTo, this.ratchet - dt * 14));
      if (this.mode === "spent" && this.wound > 0.1) this.wakeUp(now);
      moved = 2;
    }
    const all = this[this.mode](now, dt);
    return Math.max(moved, all) as Moved;
  }

  private turnRatchet(to: number): void {
    this.wound = clamp(this.wound + (this.ratchet - to) / (TAU * SPRING.wound), 0, 1);
    this.ratchet = to;
    this.coil = coilOf(this.wound);
    this.coilOld = this.wound;
  }

  private wakeUp(now: number): void {
    this.mode = "beat";
    this.next = now + 420;
  }

  private setWheel(e: number, dt: number, push = 1): void {
    drive(this.train, "escape", e, push, dt * 1.6);
  }

  private beat(now: number, dt: number): Moved {
    if (!this.swing) {
      if (now < this.next) return 0;
      const side = this.lock % 2 === 0 ? 1 : -1;
      const weak = this.wound < 0.02;
      const to = weak ? side * Math.abs(this.balance) * 0.55 : -side * swingOf(this.wound) * (1 - (1 - this.wound) ** 3 * 0.2 * this.rnd());
      this.swing = { at: now, ms: 500 + 120 * (1 - this.wound), from: this.balance, to, lets: !weak };
    }
    const s = this.swing;
    const t = clamp((now - s.at) / s.ms, 0, 1);
    const side = this.lock % 2 === 0 ? 1 : -1;
    const c = 0.5 - 0.5 * Math.cos(t * Math.PI);
    if (!s.lets) return this.faint(s, t, now);
    this.balance = lerp(s.from, s.to, c);
    const u = clamp(0.5 - (side * this.balance) / (2 * IN_FORK), 0, 1);
    const before = this.train.escape;
    this.setWheel((this.lock + wheelAt(u)) * BEAT, dt);
    this.lever = side * (1 - 2 * u);
    const all = before !== this.train.escape || (u > 0 && u < 1);
    if (t < 1) return all ? 2 : 1;
    this.lock += 1;
    this.count += 1;
    this.swing = null;
    this.wound = Math.max(0, this.wound - PER_BEAT);
    if (Math.abs(this.coilOld - this.wound) > 0.001) {
      this.coil = coilOf(this.wound);
      this.coilOld = this.wound;
    }
    const luck = 1 + (this.rnd() - 0.45) * (0.03 + 0.5 * (1 - clamp(this.wound / 0.45, 0, 1)) ** 2);
    this.next = s.at + beatMs(this.wound) * luck;
    this.on.tick(0.35 + 0.65 * clamp(this.wound / 0.5, 0, 1));
    return 2;
  }

  /** Too weak to throw the lever: it swings out, less each time, and stands. */
  private faint(s: Swing, t: number, now: number): Moved {
    const ms = 2600;
    const x = clamp((now - s.at) / ms, 0, 1);
    const side = Math.sign(s.from) || 1;
    // Never as far as the fork: that stays where it is.
    const rest = side * (IN_FORK + 0.06);
    this.balance = rest + (s.from - rest) * (0.5 + 0.5 * Math.cos(x * TAU * 2.5)) * (1 - x) ** 1.6;
    void t;
    if (x < 1) return 1;
    this.swing = null;
    this.mode = "spent";
    this.next = now + REST_MS;
    return 1;
  }

  private spent(now: number): Moved {
    if (now < this.next) return 0;
    this.mode = "wind";
    this.stroke = 0;
    this.since = now;
    this.windFrom = this.ratchet;
    return 2;
  }

  private wind(now: number): Moved {
    const t = now - this.since;
    const x = clamp(t / STROKE.move, 0, 1);
    // Pulls through, goes a little too far and drops back onto the pawl.
    const pull = smoothstep(0, 1, Math.min(1, x * 1.18)) * (STROKE.teeth + 0.3) - 0.3 * smoothstep(0.85, 1, x);
    this.turnRatchet(this.windFrom - pull * TOOTH);
    if (t >= STROKE.ms + (this.stroke % 4 === 3 ? 190 : 0)) {
      this.stroke += 1;
      this.windFrom = this.ratchet;
      this.windTo = this.ratchet;
      this.since = now;
      if (this.stroke >= STROKES) {
        this.wakeUp(now);
        return 2;
      }
      return 2;
    }
    return x < 1 ? 2 : 0;
  }

  private free(now: number, dt: number): Moved {
    const t = now - this.since;
    if (t < RUN.end) {
      this.lifted = Math.min(1, this.lifted + dt * 16);
      this.speed = this.way * RUN.top * clamp(t / RUN.up, 0, 1) ** 1.35;
      this.setWheel(this.train.escape + this.speed * dt, dt, this.way);
      // The teeth bat the lever as they rush past under it.
      this.lever = leverAt(this.train.escape / (2 * BEAT)) * (0.35 + 0.4 * Math.exp(-t / 200));
      this.balance *= Math.exp(-dt * 1.4);
      if (t + dt * 1000 >= RUN.end) {
        this.lock = Math.round((this.train.escape + this.speed * 0.02) / BEAT);
        this.settle = { x: this.train.escape - this.lock * BEAT, v: this.speed * 0.5 };
        this.speed = 0;
        this.lifted = 0;
        this.on.caught();
      }
      return 2;
    }
    if (this.lifted) {
      // The page slept through the end of the run.
      this.lifted = 0;
      this.lock = Math.round(this.train.escape / BEAT);
      this.settle = { x: 0, v: 0 };
    }
    return this.fall(now, dt, 11);
  }

  /** Drops onto the lock and shivers there. */
  private fall(now: number, dt: number, hz: number): Moved {
    this.settle = stepSpring(this.settle, 0, dt, hz, 0.28);
    const side = this.lock % 2 === 0 ? 1 : -1;
    this.setWheel(this.lock * BEAT + this.settle.x, dt);
    this.lever = lerp(this.lever, side, 1 - Math.exp(-dt * 40));
    const A = swingOf(this.wound);
    this.balance = lerp(this.balance, side * A, 1 - Math.exp(-dt * 9));
    if (Math.abs(this.settle.x) < 0.002 && Math.abs(this.settle.v) < 0.05 && Math.abs(this.balance - side * A) < 0.02) {
      this.settle = { x: 0, v: 0 };
      this.lever = side;
      this.wound = Math.max(this.wound, 0.12);
      this.mode = "beat";
      this.next = now + 520;
    }
    return 2;
  }

  private hand(_now: number, dt: number): Moved {
    const w = this.held;
    if (!w || dt <= 0) return 0;
    const here = this.train[w];
    const e = this.train.escape;
    // Weight: the hand pulls at it, it gets going and is held back by all that hangs on it.
    const goal = clamp((this.want - here) * 13, -46, 46);
    this.speed += (goal - this.speed) * (1 - Math.exp(-dt / 0.075));
    if (Math.abs(this.speed) < 0.02 && Math.abs(goal) < 0.02) {
      this.speed = 0;
      return 0;
    }
    drive(this.train, w, here + this.speed * dt);
    this.follow(e, dt);
    return 2;
  }

  /** The lever goes with the teeth as they pass; when they rush, it stands clear. */
  private follow(before: number, dt: number): void {
    const v = dt > 0 ? Math.abs(this.train.escape - before) / dt : 0;
    this.lifted += ((v > 15 ? 1 : 0) - this.lifted) * (1 - Math.exp(-dt * 14));
    const s = leverAt(this.train.escape / (2 * BEAT));
    this.lever = s * (1 - 0.6 * this.lifted);
    this.balance += (s * IN_FORK * 1.6 - this.balance) * (1 - Math.exp(-dt * 12));
  }

  private coast(now: number, dt: number): Moved {
    this.speed *= Math.exp(-dt / 0.42);
    if (Math.abs(this.speed) > 4) {
      const e = this.train.escape;
      this.setWheel(e + this.speed * dt, dt);
      this.follow(e, dt);
      return 2;
    }
    if (this.speed !== 0 || this.settle.x === 0) {
      this.lock = this.speed < -0.5 ? Math.floor(this.train.escape / BEAT) : Math.ceil(this.train.escape / BEAT - 0.02);
      this.settle = { x: this.train.escape - this.lock * BEAT || 1e-6, v: this.speed };
      this.speed = 0;
    }
    this.lifted *= Math.exp(-dt * 14);
    if (this.lifted < 0.01) this.lifted = 0;
    const m = this.fall(now, dt, 5);
    if (this.mode !== "coast") this.lifted = 0;
    return m;
  }
}

/** How far the pawl is lifted (0..1) when the ratchet wheel stands at `angle`: up the tooth's back, then it drops. */
export function pawlLift(angle: number): number {
  const p = -angle / TOOTH;
  return clamp(p - Math.floor(p + 1e-6), 0, 1);
}
