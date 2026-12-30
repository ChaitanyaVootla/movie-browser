/**
 * Batman v Superman: night rain against a red dawn. The front between them runs through the "v" of the title and up between
 * the two faces of the still; the hand carries its own side's weather with it, the letters freeze and glow with it.
 */
import type { Go, Play, Stage, SurfaceSpec } from "../kit/surface";
import { clamp, type Point } from "../kit";
import { Front, GAP, Heat, V } from "./front";
import { UNIFORMS, WEATHER } from "./weather.glsl";

/** Outline of both men: his back, cowl and chest, the arm between them, face, hair and cape. Shares of the still. */
const PEOPLE: readonly (readonly [number, number])[] = [
  [0.042, 1], [0.052, 0.92], [0.06, 0.85], [0.07, 0.77], [0.082, 0.7], [0.1, 0.63], [0.125, 0.585], [0.15, 0.55], [0.175, 0.515], [0.195, 0.487],
  [0.207, 0.45], [0.214, 0.42], [0.224, 0.4], [0.25, 0.403], [0.281, 0.41], [0.285, 0.385], [0.295, 0.345], [0.305, 0.305], [0.309, 0.285], [0.312, 0.25],
  [0.322, 0.21], [0.337, 0.175], [0.355, 0.145], [0.368, 0.115], [0.38, 0.09], [0.395, 0.103], [0.41, 0.12], [0.425, 0.128], [0.446, 0.13], [0.443, 0.11],
  [0.441, 0.085], [0.455, 0.1], [0.47, 0.118], [0.477, 0.145], [0.49, 0.172], [0.502, 0.2], [0.514, 0.24], [0.522, 0.285], [0.525, 0.34], [0.523, 0.4],
  [0.518, 0.453], [0.503, 0.45], [0.5035, 0.48], [0.5, 0.52], [0.505, 0.53], [0.503, 0.57], [0.498, 0.595], [0.487, 0.597], [0.498, 0.62], [0.508, 0.66],
  [0.518, 0.71], [0.526, 0.76], [0.531, 0.81], [0.533, 0.845], [0.545, 0.845], [0.56, 0.82], [0.57, 0.76], [0.578, 0.71], [0.595, 0.67], [0.615, 0.65],
  [0.637, 0.64], [0.655, 0.615], [0.675, 0.585], [0.68, 0.575], [0.673, 0.55], [0.655, 0.545], [0.625, 0.54], [0.613, 0.52], [0.612, 0.5], [0.61, 0.48],
  [0.606, 0.455], [0.605, 0.435], [0.602, 0.428], [0.594, 0.42], [0.589, 0.41], [0.592, 0.395], [0.597, 0.37], [0.599, 0.35], [0.5955, 0.33], [0.598, 0.305],
  [0.602, 0.27], [0.603, 0.25], [0.604, 0.23], [0.602, 0.205], [0.61, 0.19], [0.625, 0.175], [0.645, 0.16], [0.67, 0.145], [0.7, 0.138], [0.72, 0.142],
  [0.745, 0.158], [0.762, 0.175], [0.775, 0.2], [0.788, 0.225], [0.797, 0.26], [0.8, 0.3], [0.8, 0.35], [0.797, 0.39], [0.79, 0.42], [0.785, 0.45],
  [0.779, 0.467], [0.783, 0.495], [0.792, 0.525], [0.803, 0.55], [0.82, 0.552], [0.84, 0.566], [0.865, 0.6], [0.89, 0.64], [0.91, 0.68], [0.925, 0.72],
  [0.94, 0.77], [0.95, 0.82], [0.958, 0.87], [0.966, 0.93], [0.972, 1],
];
/** The rising sun over his shoulder, shares of the still. */
const SUN: Point = { x: 0.845, y: 0.475 };
const STEAM = [0.66, 0.71, 0.8] as const;
/** The still's own rain leans this way. */
const LEAN = 0.07;

const ease = (t: number): number => t * t * (3 - 2 * t);

class Storm implements Play {
  private readonly front: Front;
  private readonly heat: Heat;
  private readonly v: Point;
  /** Seconds the air still moves by itself, and how fast it does (1 = as it falls, 0 = held still like the photograph). */
  private awake = 8;
  private pace = 1;
  private clouds = 0;
  private falls = 0;
  private lean = LEAN;
  private wind = 0;
  private held = 0;
  private grip: "line" | 1 | -1 = 1;
  private readonly bolts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private readonly fire = [0, 0, 0];
  private shape = 1;
  private lastFire = -9;
  /** Seconds since both sides ran into each other; -1 = they have not. */
  private crash = -1;
  private hissed = 0;
  /** How clear the air still was when they ran into each other again. */
  private left = 0;
  /** On a phone everything is half as big, also a knock. */
  private readonly k: number;

  constructor(private readonly o: Stage) {
    const { scene: s } = o;
    this.k = s.phone ? 0.5 : 1;
    this.front = new Front(s);
    this.heat = new Heat(this.front, s.ink);
    this.v = { x: s.ink.left + V.x * s.ink.width, y: s.ink.top + V.y * s.ink.height };
    o.bits.floor = () => Infinity;
  }

  private wake(seconds: number): void {
    this.awake = Math.max(this.awake, seconds);
  }

  /** A discharge; not more than two in a second, or it flickers. */
  private spark(a: Point, b: Point, much: number): void {
    if (this.o.now() - this.lastFire < 0.45) return;
    this.lastFire = this.o.now();
    const i = this.fire.indexOf(Math.min(...this.fire));
    this.bolts.splice(i * 4, 4, a.x, a.y, b.x, b.y);
    this.fire[i] = much;
    this.shape = this.o.rng() * 50;
  }
  /** The point of the front nearest to a place. */
  private meet(p: Point): Point {
    return this.front.isUpright(p) ? { x: this.front.upright.at(p.y), y: p.y } : { x: p.x, y: this.front.level.at(p.x) };
  }
  private knock(p: Point, speed: number, wide: number): void {
    const { front, k } = this;
    if (front.isUpright(p)) front.upright.kick(p.y, speed * k, wide * k);
    else front.level.kick(p.x, speed * k, wide * k);
  }

  stroke: Play["stroke"] = ({ from, to, speed, way }) => {
    const { front, o } = this;
    if (way < 30 && this.held < 0.95) {
      const d = front.side(from.x, from.y);
      this.grip = Math.abs(d) < 34 ? "line" : d < 0 ? 1 : -1;
    }
    this.held = 1;
    this.wake(3.2);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    this.wind = clamp(this.wind + dx / 260, -0.75, 0.75);
    o.field.stroke(from.x, from.y, to.x, to.y, 40, 12 + 16 * Math.min(1, speed / 1600));
    const r = o.scene.phone ? 34 : 62;
    if (this.grip === "line") {
      if (front.isUpright(from)) front.upright.pull(to.y, dx, 120);
      else front.level.pull(to.x, dy, 130);
      return;
    }
    if (!front.isUpright(to) || this.grip === -1) front.level.press(to.x, to.y, r, this.grip);
    if (front.isUpright(to)) front.upright.press(to.y, to.x, r, this.grip);
  };

  click: Play["click"] = (go: Go, x, y) => {
    const { o, v } = this;
    const p = { x, y };
    const at = this.meet(p);
    // The side that was hit strikes.
    const way = this.front.side(x, y) < 0 ? 1 : -1;
    this.wake(4.5);
    this.burst(p, way);
    if (go === 1) {
      this.knock(p, way * 1050, 120);
      const far = Math.hypot(p.x - at.x, p.y - at.y);
      this.spark(far > 30 ? p : { x: x - 90, y: y - 26 }, far > 30 ? at : { x: x + 90, y: y + 20 }, 1.25);
      this.puffs(at, 7, 40);
    } else if (go === 2) {
      // The answer: the other side comes back along the whole line.
      const { level, upright } = this.front;
      for (let i = 0; i < 6; i++) {
        o.time.after(i * 0.11, () => {
          for (const d of [-1, 1]) level.kick(x + d * i * 150 * this.k, -way * 620 * this.k, 110 * this.k);
          upright.kick(o.scene.height * (0.6 - i * 0.12), -way * 300 * this.k, 90 * this.k);
        });
      }
      for (const [i, d] of [0, -1, 1].entries()) {
        o.time.after(0.05 + i * 0.5, () => {
          const q = clamp(x + d * 210, 60, o.scene.width * (o.scene.phone ? 0.95 : 0.44));
          this.spark({ x: q - 70, y: level.at(q - 70) - 40 }, { x: q + 60, y: level.at(q + 60) + 34 }, 1.1);
        });
      }
    } else if (this.crash < 0 || this.crash > 2.6) {
      this.left = this.clear();
      this.crash = 0;
      this.wake(8.5);
      o.time.after(0.46, () => {
        for (const wide of [16, 60]) {
          o.bits.throw({ kind: "drop", n: 46, x: v.x, y: v.y, wide, size: [0.8, 2.4], speed: 1250, angle: 0, spread: Math.PI, color: [0.74, 0.82, 0.95], life: 0.75 });
        }
      });
    }
  };

  /** What the hand throws up: water in the rain, sparks in the heat. */
  private burst(p: Point, way: 1 | -1): void {
    const { bits } = this.o;
    for (const wide of [3, 14]) {
      if (way > 0) bits.throw({ kind: "drop", n: 9, ...p, wide, size: [0.7, 2], speed: 330, angle: -Math.PI / 2, spread: 1.5, color: [0.72, 0.82, 0.98], life: 0.9 });
      else bits.throw({ kind: "spark", n: 10, ...p, wide, size: [1.1, 2.8], speed: 300, angle: -Math.PI / 2, spread: 2.6, color: [1, 0.58, 0.2], life: 0.9 });
    }
  }

  private puffs(p: Point, n: number, wide: number): void {
    this.o.bits.throw({ kind: "puff", n, x: p.x, y: p.y, wide, size: [7, 30], speed: 60, angle: -Math.PI / 2, spread: 1.1, color: STEAM, life: 2 });
  }

  alone(turn: number): void {
    const { o, front, v } = this;
    this.wake(turn === 1 ? 7 : 5);
    const way = turn % 2 ? 1 : -1;
    const x = o.scene.ink.left + o.scene.ink.width * (0.3 + 0.4 * o.rng());
    for (let i = 0; i < 5; i++) o.time.after(i * 0.12, () => front.level.kick(x, way * 95 * this.k, 170 * this.k));
    o.time.after(0.7, () => front.upright.kick(o.scene.height * 0.3, -way * 260 * this.k, 110 * this.k));
    o.time.after(1.1, () => this.spark({ x: v.x - 62, y: front.level.at(v.x - 62) - 24 }, { x: v.x - 190, y: front.level.at(v.x - 190) + 20 }, 0.95));
    if (!o.scene.phone) {
      const s = o.scene.still;
      o.time.after(2, () => this.spark({ x: s.left + s.width * (GAP - 0.02), y: s.height * 0.05 }, { x: s.left + s.width * (GAP + 0.02), y: s.height * 0.24 }, 0.8));
    }
  }

  step(dt: number): boolean {
    this.awake -= dt;
    // The air slows down until it stands still, as in the photograph.
    const calm = this.crash > 1.15 && this.crash < 2.3;
    const want = calm ? 0 : clamp(this.awake / 2.6, 0, 1);
    this.pace += (want - this.pace) * (1 - Math.exp(-dt * (want > this.pace ? 9 : 5)));
    if (this.pace < 0.004 && want === 0) this.pace = 0;
    this.clouds += dt * this.pace * (this.held > 0.5 ? 1.8 : 1);
    this.falls += dt * this.pace;
    this.wind *= Math.exp(-dt * 1.7);
    this.lean += (LEAN - this.wind - this.lean) * (1 - Math.exp(-dt * 7)) * Math.min(1, this.pace * 2);
    this.held = Math.max(0, this.held - dt / 0.6);
    for (let i = 0; i < 3; i++) this.fire[i] = this.fire[i] < 0.01 ? 0 : this.fire[i] * Math.exp(-dt * 6.5);
    if (this.crash >= 0) {
      const was = this.crash;
      this.crash += dt;
      if (was < 0.44 && this.crash >= 0.44) {
        for (const [far, speed] of [[0, 700], [-260, -500], [260, -500]]) this.front.level.kick(this.v.x + far * this.k, speed * this.k, 90 * this.k);
      }
      if (this.crash > 5.2) this.crash = -1;
    }
    const taut = this.taut();
    const a = this.front.level.step(dt, Math.max(this.held > 0.25 ? 1 : 0, taut > 0.5 ? 0.2 : 0));
    const b = this.front.upright.step(dt, this.held > 0.25 ? 1 : 0);
    this.hissed += dt;
    const warm = this.heat.step(dt, (p, hot) => {
      if (this.hissed < 0.03 || this.crash >= 0) return;
      this.hissed = 0;
      this.o.bits.throw({ kind: "puff", n: 1, x: p.x, y: p.y - 6, wide: 24, size: [8, 34], speed: 52, angle: -Math.PI / 2, spread: 0.5, color: STEAM, life: 1.6 + hot });
    });
    return this.pace > 0 || a || b || warm || this.held > 0 || this.crash >= 0 || this.fire.some((f) => f > 0);
  }

  private taut(): number {
    const t = this.crash;
    return t < 0 ? 0 : t < 0.44 ? ease(t / 0.44) : Math.max(0, 1 - (t - 0.44) / 0.25);
  }

  /** How clear the air is behind the ring. */
  private clear(): number {
    const t = this.crash - 0.44;
    return t > 0 ? 1 - ease(clamp((t - 2) / 2.2, 0, 1)) : 0;
  }

  values(): ReturnType<NonNullable<Play["values"]>> {
    const { scene: s } = this.o;
    const t = this.crash - 0.44;
    const ring = t > 0 ? [s.width * 1.25 * (1 - Math.exp(-1.7 * t)), this.clear()] : this.crash >= 0 ? [9e3, this.left * (1 - this.crash / 0.44)] : [0, 0];
    return {
      uLevel: this.front.level.now(),
      uUpright: this.front.upright.now(),
      uHeat: Array.from(this.heat.t),
      uAir: [this.clouds, this.falls, this.lean, this.taut()],
      uRing: [this.v.x, this.v.y, ...ring],
      uBolt: this.bolts,
      uFire: [...this.fire, this.shape],
      uSunAt: [
        s.still.left + s.still.width * SUN.x, s.still.top + s.still.height * SUN.y,
        s.phone ? s.still.top + s.still.height * 0.7 : s.height + 1e4, s.phone ? s.still.top + s.still.height * 0.88 : s.height + 2e4,
      ],
    };
  }
}

export const STORM_FRONT: SurfaceSpec = {
  id: "storm-front",
  picture: "doiUtOHzcxXFl0GVQ2n8Ay6Pirx",
  people: PEOPLE,
  material: WEATHER,
  uniforms: UNIFORMS,
  letters: "mine",
  heal: 1.4,
  rim: 0,
  alone: [0.4, 16, 28],
  follow: true,
  play: (stage) => new Storm(stage),
};
