/** The wind and its leaves (pure): one spinning ball, one stream through the hero, the little whirls of a click and the great spiral. */
import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { onWay, type WindScene } from "./layout";

type V3 = [number, number, number];
/** Numbers per leaf for the renderer: x y z size, direction and roll, colour bend seed alpha. */
export const LEAF_FLOATS = 12;

interface Leaf {
  p: V3;
  v: V3;
  /** Which way it points. */
  d: V3;
  roll: number;
  size: number;
  hue: number;
  bend: number;
  seed: number;
  /** Its place in the ball: angle, height over the equator, distance in radii. Null: it goes with the stream. */
  ball: { phase: number; lat: number; far: number; own: number } | null;
  /** Its place in the stream: how far along, beside and before it. */
  way: { s: number; off: number; z: number; own: number };
  /** 1 = blown loose, 0 = held by the wind. */
  loose: number;
  hz: number;
  whirl: number;
}

interface Whirl extends Point {
  age: number;
  life: number;
  r: number;
}

/** The equator lies tilted: we look on the ball from a little above. */
const ROLL = -0.34;
const TILT = 0.94;
const E1: V3 = [Math.cos(ROLL), Math.sin(ROLL), 0];
const E2: V3 = [-Math.sin(ROLL) * Math.cos(TILT), Math.cos(ROLL) * Math.cos(TILT), Math.sin(TILT)];
const AXIS: V3 = [Math.sin(ROLL) * Math.sin(TILT), -Math.cos(ROLL) * Math.sin(TILT), Math.cos(TILT)];
const around = (phase: number, lat: number, r: number): V3 => {
  const [c, s, l, h] = [Math.cos(phase) * Math.cos(lat) * r, Math.sin(phase) * Math.cos(lat) * r, Math.sin(lat) * r, 0];
  return [E1[0] * c + E2[0] * s + AXIS[0] * l + h, E1[1] * c + E2[1] * s + AXIS[1] * l, E1[2] * c + E2[2] * s + AXIS[2] * l];
};
const tangent = (phase: number): V3 => {
  const [c, s] = [-Math.sin(phase), Math.cos(phase)];
  return [E1[0] * c + E2[0] * s, E1[1] * c + E2[1] * s, E1[2] * c + E2[2] * s];
};

/** The great spiral takes this long; the ball is drawn tight before it opens. */
const GREAT = 5.6;
const DRAW = 0.75;

export class Wind {
  readonly leaves: Leaf[];
  /** The ball's middle, its turning (radians a second), how tight it is and the light in it. */
  c: Point;
  spin = 0;
  tight = 0;
  light = 0.55;
  phase = 0;
  /** The stream's speed, 1 = brisk. */
  flow = 0;
  flown = 0;
  whirls: Whirl[] = [];
  /** Seconds into the great spiral; negative = none. */
  great = -1;
  private cv: Point = { x: 0, y: 0 };
  private hand: Point | null = null;
  private last: Point | null = null;
  private turn = 0;
  private flight = 0;
  private tick = 0;

  constructor(readonly scene: WindScene, private readonly rng: Rng) {
    this.c = { ...scene.home };
    this.leaves = Array.from({ length: scene.leaves }, (_, i) => this.make(i));
    this.leaves.forEach((l) => {
      const t = this.goal(l, 0);
      l.p = t.p;
      l.d = t.d;
    });
  }

  private make(i: number): Leaf {
    const { rng } = this;
    const { r } = this.scene;
    const inBall = i % 20 < 12;
    const disc = inBall && i % 3 === 0;
    const near = rng() ** 3;
    const tone = rng();
    return {
      p: [0, 0, 0], v: [0, 0, 0], d: [1, 0, 0],
      roll: between(rng, -1, 1) + (rng() < 0.2 ? 2.4 : 0),
      size: inBall ? r * (disc ? between(rng, 0.2, 0.34) : between(rng, 0.26, 0.4)) : clamp(r * lerp(0.2, 0.62, near), 11, 70),
      // Mostly green, some that have begun to turn.
      hue: tone < 0.76 ? tone * 0.55 : tone < 0.9 ? 0.66 : 1,
      bend: between(rng, -0.9, 1.1),
      seed: rng(),
      ball: inBall ? { phase: i * 2.39996, lat: disc ? between(rng, -0.08, 0.08) : clamp((rng() + rng() + rng() - 1.5) * 1.15, -1.2, 1.2), far: disc ? 1.12 + 0.75 * rng() ** 1.4 : between(rng, 0.86, 1.04), own: between(rng, 0.85, 1.15) } : null,
      way: { s: (i * 0.61803) % 1, off: (rng() + rng() - 1) * r * 0.45, z: near * 160 - 40, own: between(rng, 0.7, 1.35) },
      loose: 0,
      hz: between(rng, 1.5, 3.4),
      whirl: -1,
    };
  }

  /** How far the great spiral is open, 0..1. */
  get open(): number {
    return this.great < 0 ? 0 : smoothstep(DRAW, DRAW + 0.7, this.great) * (1 - smoothstep(GREAT - 1.5, GREAT - 0.2, this.great));
  }

  /** How dark the far leaves of the stream are where they begin and end. */
  private goal(l: Leaf, i: number): { p: V3; d: V3; fade: number } {
    const { scene, c } = this;
    const w = this.whirls[l.whirl];
    if (w) {
      const a = l.way.s * 40 + w.age * 9;
      const r = w.r * (0.45 + 0.65 * l.seed) * smoothstep(0, 0.25, w.age);
      const o = around(a, (l.seed - 0.5) * 0.7, r);
      return { p: [w.x + o[0], w.y + o[1], o[2] + 40], d: tangent(a), fade: 1 };
    }
    let p: V3;
    let d: V3;
    let fade = 1;
    if (l.ball) {
      const { phase, lat, far, own } = l.ball;
      const a = phase + this.phase * own * (far > 1.1 ? 0.62 : 1);
      const r = scene.r * lerp(far, 0.62 + 0.22 * l.seed, this.tight * 0.85);
      const o = around(a, lat, r);
      p = [c.x + o[0], c.y + o[1], o[2]];
      d = tangent(a);
    } else {
      const s = (l.way.s + this.flown * l.way.own) % 1;
      const at = onWay(scene.way, s);
      const wave = Math.sin(s * 19 + l.seed * 30) * scene.r * 0.12;
      const off = l.way.off + wave;
      p = [at.x - at.dy * off, at.y + at.dx * off, l.way.z];
      d = [at.dx, at.dy + Math.cos(s * 19 + l.seed * 30) * 0.3, (l.seed - 0.5) * 0.6];
      fade = 1;
    }
    const open = this.open;
    const pull = this.great >= 0 && this.great < DRAW ? smoothstep(0, DRAW, this.great) : 0;
    if (pull > 0 && !l.ball) {
      const o = around(l.way.s * 30 + this.phase, (l.seed - 0.5) * 1.6, scene.r * (0.7 + 0.4 * l.seed));
      p = [lerp(p[0], c.x + o[0], pull), lerp(p[1], c.y + o[1], pull), lerp(p[2], o[2], pull)];
    }
    if (open > 0) {
      const q = ((i * 0.61803) % 1) ** 0.75;
      const a = (i % 2) * Math.PI + 3.1 * Math.log(1 + q * 6) + (l.seed - 0.5) * 0.55 + this.great * (1.5 - q * 0.7);
      const r = scene.r * 0.75 + q * Math.max(scene.width * 0.54, 330);
      const g: V3 = [scene.home.x + Math.cos(a) * r, scene.home.y + q * scene.r * 1.5 + Math.sin(a) * r * 0.5, Math.sin(a) * r * 0.3 + (l.seed - 0.5) * 60];
      p = [lerp(p[0], g[0], open), lerp(p[1], g[1], open), lerp(p[2], g[2], open)];
      d = [lerp(d[0], -Math.sin(a), open), lerp(d[1], Math.cos(a) * 0.5, open), lerp(d[2], Math.cos(a) * 0.3, open)];
    }
    return { p, d, fade };
  }

  /** The hand takes the wind; the ball comes to it. */
  take(p: Point): void {
    if (this.great >= 0) return;
    this.hand = { ...p };
    this.last = null;
    this.flight = 0;
    this.spin = Math.max(this.spin, 3);
  }

  /** The hand moves at `v`: the quicker it turns, the quicker and tighter the ball. */
  lead(p: Point, v: Point): void {
    if (!this.hand) return;
    this.hand = { ...p };
    const quick = Math.hypot(v.x, v.y);
    if (this.last && quick > 80) {
      const cross = this.last.x * v.y - this.last.y * v.x;
      const long = Math.hypot(this.last.x, this.last.y) * quick;
      if (long > 0) this.turn = lerp(this.turn, clamp((cross / long) * 60, -14, 14), 0.25);
      this.spin += (clamp(Math.abs(this.turn) * 1.5 + quick * 0.003, 2, 17) - this.spin) * 0.12;
    }
    this.last = { ...v };
    this.brush(p, v, 1);
  }

  /** Let go: a quick hand throws it, a slow one lets it drift home. */
  release(v: Point | null): void {
    if (!this.hand) return;
    this.hand = null;
    const quick = v ? Math.hypot(v.x, v.y) : 0;
    if (!v || quick < 260) return;
    const go = clamp(quick, 700, 1700) / quick;
    this.cv = { x: v.x * go, y: v.y * go };
    this.flight = 0.62;
    this.spin = Math.max(this.spin, 9);
    this.flow = Math.max(this.flow, 0.6);
  }

  /** A hand that passes blows the leaves beside it along. */
  brush(p: Point, v: Point, how: number): boolean {
    let any = false;
    const reach = this.scene.r * 0.75 + 18;
    for (const l of this.leaves) {
      const near = 1 - Math.hypot(l.p[0] - p.x, l.p[1] - p.y) / reach;
      if (near <= 0) continue;
      any = true;
      l.v[0] += v.x * near * 0.1 * how;
      l.v[1] += v.y * near * 0.1 * how;
      l.v[2] += Math.hypot(v.x, v.y) * near * 0.05 * (l.seed - 0.3);
    }
    return any;
  }

  /** The wind blows by itself for a while. */
  breeze(spin: number, flow: number): void {
    this.spin = Math.max(this.spin, spin);
    this.flow = Math.max(this.flow, flow);
  }

  whirl(x: number, y: number, r: number, share: number): void {
    const n = this.whirls.length;
    this.whirls.push({ x, y, r, age: 0, life: 1.9 });
    // The nearest leaves go to it, so the ball itself stays.
    const free = this.leaves.filter((l) => l.whirl < 0 && (!l.ball || l.ball.far > 1.1));
    free.sort((a, b) => Math.hypot(a.p[0] - x, a.p[1] - y) - Math.hypot(b.p[0] - x, b.p[1] - y));
    free.slice(0, Math.round(this.leaves.length * share)).forEach((l) => {
      l.whirl = n;
      l.loose = 0;
    });
    this.breeze(5, 0.4);
  }

  /** The third click: all leaves into the ball, then the great spiral. False while one is on its way. */
  greatSpiral(): boolean {
    if (this.great >= 0) return false;
    this.hand = null;
    this.flight = 0;
    this.great = 0;
    this.spin = 9;
    return true;
  }

  private burst(from: Point, along: Point, force: number): void {
    for (const l of this.leaves) {
      const [x, y, z] = [l.p[0] - from.x, l.p[1] - from.y, l.p[2]];
      const far = Math.hypot(x, y, z) || 1;
      if (far > this.scene.r * 2.4) continue;
      const f = force * (0.4 + 0.9 * l.seed);
      l.v = [(x / far) * f + along.x * (0.2 + 0.5 * l.seed), (y / far) * f + along.y * (0.2 + 0.5 * l.seed), (z / far) * f * 0.5];
      l.loose = 1;
    }
  }

  private middle(dt: number): void {
    const { home, width, height, r } = this.scene;
    if (this.flight > 0) {
      this.flight -= dt;
      this.c.x += this.cv.x * dt;
      this.c.y += this.cv.y * dt;
      const out = this.c.x < r * 0.4 || this.c.x > width - r * 0.4 || this.c.y < r * 0.3 || this.c.y > Math.min(height, 620) - r * 0.4;
      if (this.flight <= 0 || out) {
        this.flight = 0;
        this.burst(this.c, { x: this.cv.x * 0.45, y: this.cv.y * 0.45 }, 330);
        this.light = 1.5;
        this.c = { ...home };
        this.cv = { x: 0, y: 0 };
      }
      return;
    }
    const to = this.hand ?? home;
    const hz = this.hand ? 6 : 1.1;
    const w = Math.PI * 2 * hz;
    this.cv.x += (w * w * (to.x - this.c.x) - 2 * w * this.cv.x) * dt;
    this.cv.y += (w * w * (to.y - this.c.y) - 2 * w * this.cv.y) * dt;
    this.c.x += this.cv.x * dt;
    this.c.y += this.cv.y * dt;
  }

  /** One step; false when nothing moves any more. */
  step(dt: number): boolean {
    this.tick += dt;
    this.middle(dt);
    if (this.great >= 0) {
      const before = this.great;
      this.great += dt;
      if (this.great < DRAW) this.spin = lerp(9, 18, this.great / DRAW);
      if (before < DRAW && this.great >= DRAW) this.light = 2;
      if (this.great >= GREAT) this.great = -1;
      this.flow = 0.35;
    }
    if (!this.hand && this.great < 0) {
      this.spin = Math.max(0, this.spin * Math.exp(-dt * 0.62) - 0.22 * dt);
    }
    this.flow = Math.max(0, this.flow * Math.exp(-dt * 0.42) - 0.018 * dt);
    this.phase += this.spin * dt;
    this.flown += this.flow * dt * 0.16;
    const pulled = this.great >= 0 && this.great < DRAW ? 1 : 0;
    this.tight += (Math.max(pulled, smoothstep(4, 14, this.spin) * (this.hand || this.flight > 0 ? 1 : 0.6)) - this.tight) * (1 - Math.exp(-dt * 4));
    const glow = this.open > 0.05 ? 1.05 : 0.55 + this.tight * 0.75;
    this.light += (glow - this.light) * (1 - Math.exp(-dt * 3.2));
    this.whirls.forEach((w) => (w.age += dt));
    this.whirls.forEach((w, n) => {
      if (w.age < w.life) return;
      for (const l of this.leaves) {
        if (l.whirl !== n) continue;
        const [x, y] = [l.p[0] - w.x, l.p[1] - w.y];
        const far = Math.hypot(x, y) || 1;
        l.v = [(x / far) * 260, (y / far) * 260 - 60, 40];
        l.loose = 0.9;
        l.whirl = -1;
      }
    });
    if (this.whirls.length && this.whirls.every((w) => w.age >= w.life)) this.whirls = [];
    const n = Math.max(1, Math.ceil(dt / 0.017));
    let quickest = 0;
    for (let k = 0; k < n; k++) quickest = this.move(dt / n);
    const busy = this.hand !== null || this.flight > 0 || this.great >= 0 || this.whirls.length > 0;
    return busy || this.spin > 0.02 || this.flow > 0.004 || quickest > 2.5 || Math.hypot(this.cv.x, this.cv.y) > 2;
  }

  private move(dt: number): number {
    let quickest = 0;
    this.leaves.forEach((l, i) => {
      const { p: t, d } = this.goal(l, i);
      const hold = (1 - l.loose) ** 2;
      const w = Math.PI * 2 * l.hz * (this.great >= 0 ? 0.6 : l.whirl >= 0 ? 1.5 : 1);
      // A leaf of the stream that begins its way again does not fly back through the picture.
      if (!l.ball && l.whirl < 0 && hold > 0.9 && this.great < 0 && l.p[0] - t[0] > this.scene.width * 0.75) {
        l.p = [...t];
        l.v = [0, 0, 0];
      }
      const drag = Math.exp(-dt * 1.5);
      let sum = 0;
      for (let a = 0; a < 3; a++) {
        const lead = l.ball && l.whirl < 0 && this.open === 0 ? d[a] * this.spin * this.scene.r * 0.8 : 0;
        const pull = w * w * (t[a] - l.p[a]) - 2 * w * (l.v[a] - clamp(lead, -900, 900));
        l.v[a] = l.v[a] * (hold < 1 ? drag : 1) + pull * hold * dt;
        sum += l.v[a] ** 2;
      }
      if (l.loose > 0) {
        l.v[1] += 90 * l.loose * dt;
        l.v[0] += Math.sin(this.tick * 3 + l.seed * 40) * 130 * l.loose * dt;
        l.loose = Math.max(0, l.loose - dt / 1.5);
      }
      for (let a = 0; a < 3; a++) l.p[a] += l.v[a] * dt;
      const quick = Math.sqrt(sum);
      const own = smoothstep(120, 500, quick) * 0.6;
      const turn = Math.min(1, dt * 7);
      for (let a = 0; a < 3; a++) l.d[a] += (lerp(d[a], quick > 1 ? l.v[a] / quick : d[a], own) - l.d[a]) * turn;
      l.roll += dt * (quick / 90) * (l.seed < 0.5 ? 1 : -1) * (0.35 + l.loose * 1.6);
      if (quick > quickest) quickest = quick;
    });
    return quickest;
  }

  /** The leaves for the renderer, back ones first; returns how many lie behind the ball's middle. */
  write(out: Float32Array): number {
    const order = [...this.leaves].sort((a, b) => a.p[2] - b.p[2]);
    let behind = 0;
    order.forEach((l, i) => {
      if (l.p[2] < 0) behind = i + 1;
      out.set([l.p[0], l.p[1], l.p[2], l.size * (1 + this.open * 0.5), l.d[0], l.d[1], l.d[2], l.roll, l.hue, l.bend, l.seed, 1], i * LEAF_FLOATS);
    });
    return behind;
  }
}

/** The drawn lines of the wind: each a row of points with a width that runs out at both ends. */
export interface Stroke {
  points: V3[];
  width: number;
  alpha: number;
}

export function strokesOf(w: Wind): Stroke[] {
  const { scene, c } = w;
  const n = 26;
  const list: Stroke[] = [];
  const open = w.open;
  const fast = smoothstep(0.5, 8, w.spin);
  const shut = 1 - open;
  for (let i = 0; i < 15 && shut > 0.02; i++) {
    const seed = (i * 0.7549) % 1;
    const outer = i % 3 === 0;
    const r = scene.r * lerp(outer ? 1.25 + seed * 0.5 : 0.7 + seed * 0.42, 0.55 + seed * 0.5, w.tight * 0.8);
    const lat = outer ? 0 : (seed - 0.5) * 1.7;
    const from = i * 2.4 + w.phase * (outer ? 0.7 : 1.05);
    const long = (outer ? 1.5 : 1.1) + seed + fast * 1.4;
    list.push({ points: Array.from({ length: n }, (_, k) => { const o = around(from + (k / (n - 1)) * long, lat, r * (outer ? 1 - 0.16 * (k / (n - 1)) : 1)); return [c.x + o[0], c.y + o[1], o[2]]; }), width: scene.r * (outer ? 0.035 : 0.05), alpha: (0.62 + 0.38 * fast) * shut });
  }
  for (let i = 0; i < 9 && shut > 0.02; i++) {
    const seed = (i * 0.618) % 1;
    const s0 = (seed + w.flown * 1.5 + i * 0.09) % 1;
    const long = 0.14 + 0.12 * ((i * 0.37) % 1);
    const off = (((i * 0.53) % 1) - 0.5) * scene.r * 1.1;
    list.push({ points: Array.from({ length: n }, (_, k) => { const at = onWay(scene.way, s0 + (k / (n - 1)) * long); const o = off + Math.sin(k * 0.22 + i) * scene.r * 0.08; return [at.x - at.dy * o, at.y + at.dx * o, 0]; }), width: scene.r * 0.03, alpha: (s0 + long > 1 ? 0 : 0.6) * shut });
  }
  for (let i = 0; i < 16 && open > 0.02; i++) {
    const q0 = 0.05 + 0.6 * ((i * 0.618) % 1);
    list.push({ points: Array.from({ length: n }, (_, k) => { const q = q0 + (k / (n - 1)) * 0.22; const a = (i % 2) * Math.PI + 3.1 * Math.log(1 + q * 6) + (((i * 0.37) % 1) - 0.5) * 0.7 + w.great * (1.5 - q0 * 0.7); const r = scene.r * 0.75 + q * Math.max(scene.width * 0.54, 330); return [scene.home.x + Math.cos(a) * r, scene.home.y + q * scene.r * 1.5 + Math.sin(a) * r * 0.5, Math.sin(a) * r * 0.3]; }), width: 3 + q0 * 5, alpha: open * 0.85 });
  }
  for (const v of w.whirls) {
    const k0 = v.age / v.life;
    for (let i = 0; i < 5; i++) list.push({ points: Array.from({ length: n }, (_, k) => { const o = around(i * 1.3 + v.age * 10 + (k / (n - 1)) * 2.1, (i - 2) * 0.22, v.r * (0.6 + i * 0.13) * smoothstep(0, 0.2, k0)); return [v.x + o[0], v.y + o[1], o[2] + 40]; }), width: 3.2, alpha: 1 - smoothstep(0.6, 1, k0) });
  }
  return list;
}
