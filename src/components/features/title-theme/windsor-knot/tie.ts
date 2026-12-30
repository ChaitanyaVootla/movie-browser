/** The tie itself (pure): places in the silk that lie on its way, an end that swings like something heavy, and the folded band drawn round it. */
import { clamp, smoothstep } from "../kit/geometry";
import { CORNER, type Mesh } from "../kit/mesh/mesh";
import { halfWidth, KNOB, lengthTo, lie, openness, reader, TIED, type Place, type Pose, type Seat } from "./path";

export const NODES = 260;
/** Corners round the band: its face, an edge, its back, an edge. */
const FACE = 11;
export const ROUND = FACE * 2 + 4;
const STEP = 1 / 120;
/** Points of the end that swings. */
const LINKS = 32;

export const tieMesh = (): Mesh => {
  const order: number[] = [];
  for (let i = 0; i < NODES - 1; i++) for (let j = 0; j < ROUND - 1; j++) {
    if (j === FACE - 1 || j === FACE + 1 || j === FACE * 2 + 1) continue;
    const c = i * ROUND + j;
    order.push(c, c + 1, c + ROUND, c + 1, c + ROUND + 1, c + ROUND);
  }
  return { points: new Array<number>(NODES * ROUND * CORNER).fill(0), order };
};

export class Tie implements Pose {
  /** Place, across, half width, cone, silk from the tail, how loose it hangs: by node. */
  readonly at = new Float32Array(NODES * 3);
  readonly side = new Float32Array(NODES * 3);
  readonly wide = new Float32Array(NODES);
  private readonly cone = new Float32Array(NODES);
  private readonly bunch = new Float32Array(NODES);
  private readonly silk = new Float32Array(NODES);
  private readonly hang = new Float32Array(NODES);
  private readonly full = new Float32Array(NODES);
  /** How it lay before a leap, and how much of that is still seen. */
  private readonly old = [this.at, this.side, this.wide, this.cone, this.bunch].map((a) => new Float32Array(a.length));
  blend = 0;
  private marks = [1, 2];
  private before = [1, 2];
  private readonly out = new Float32Array(NODES * ROUND * CORNER);
  /** What the hand has moved: x and y, and their speeds. */
  private readonly off = new Float32Array(NODES * 2);
  private readonly offV = new Float32Array(NODES * 2);
  /** The end swings by angles, so it can neither stretch nor crumple: aside, towards us, about itself. */
  private readonly turn = [0, 1, 2].map(() => ({ a: new Float32Array(LINKS), v: new Float32Array(LINKS) }));
  private owed = 0;
  private head = NaN;
  /** Length of all the silk at rest. */
  readonly all: number;

  made = TIED;
  loose = 0;
  tight = 0;
  sway: [number, number] = [0, 0];
  lift = 0;
  slide = 0;
  /** While it is tied it keeps strictly to its lane. */
  strict = false;
  moving = true;

  constructor(readonly seat: Seat) {
    this.all = lie(seat, this).tip;
    this.lay();
  }

  /** From how it lies now it goes softly into the next pose: `blend` 1 .. 0. */
  leap(): void {
    [this.at, this.side, this.wide, this.cone, this.bunch].forEach((a, n) => this.old[n].set(a));
    this.before = this.marks;
    this.blend = 1;
  }

  /** Puts every place in the silk where it belongs now. */
  lay(): void {
    const { seat, at, side, wide, cone, bunch, silk, hang, off } = this;
    const { k } = seat;
    const { way, tip, free, swings } = lie(seat, this);
    const read = reader(way);
    const g: Place = { p: [0, 0, 0], s: [0, 0, 0], w: 1, cone: 0 };
    const d = tip / (NODES - 1);
    // Silk that the wraps need or give comes from behind the title, where nobody sees it.
    const [a, b] = seat.short ? [lengthTo(way, KNOB.tail), lengthTo(way, KNOB.wrap)] : [lengthTo(way, KNOB.bend + 1), lengthTo(way, KNOB.wrap - 1)];
    const most = 44 * k;
    const last = [0, 0, 0];
    const own = [0, 0, 0];
    const [lo, hi] = [seat.lane[0] - (this.strict ? 0 : 16 * k), seat.lane[1]];
    for (let i = 0; i < NODES; i++) {
      const o = i * 3;
      const q = i * d;
      read(q, g);
      silk[i] = q + (this.all - this.slide - tip) * smoothstep(a, b, q);
      const h = smoothstep(free, free + 90 * k, q) * swings;
      hang[i] = h;
      const x = clamp((q - free) / Math.max(1, tip - free), 0, 1) * (LINKS - 1);
      const [n, f] = [Math.min(LINKS - 2, Math.floor(x)), x - Math.min(LINKS - 2, Math.floor(x))];
      const [aside, near, about] = this.turn.map((t) => (t.a[n] + (t.a[n + 1] - t.a[n]) * f) * h);
      if (h > 0 && i > 0) {
        const v = [g.p[0] - own[0], g.p[1] - own[1], g.p[2] - own[2]];
        const l = Math.hypot(v[0], v[1], v[2]);
        v[0] += l * Math.sin(aside);
        v[1] *= Math.cos(aside) * Math.cos(near);
        v[2] += l * Math.sin(near);
        const s = l / (Math.hypot(v[0], v[1], v[2]) || 1);
        for (let c = 0; c < 3; c++) at[o + c] = last[c] + v[c] * s;
      } else {
        const calm = 1 - smoothstep(lengthTo(way, KNOB.wrap - 1), lengthTo(way, KNOB.wrap), q) * 0.8;
        at.set(g.p, o);
        at[o] += most * Math.tanh(off[i * 2] / most) * calm;
        at[o + 1] += most * Math.tanh(off[i * 2 + 1] / most) * calm;
      }
      for (let c = 0; c < 3; c++) [last[c], own[c]] = [at[o + c], g.p[c]];
      // Never into the wall.
      const [c, s] = [Math.cos(about), Math.sin(about)];
      side[o] = g.s[0] * c - g.s[2] * s;
      side[o + 1] = g.s[1];
      side[o + 2] = g.s[2] * c + g.s[0] * s;
      const half = halfWidth(this.all - silk[i], q, k);
      this.full[i] = half;
      wide[i] = half * g.w;
      cone[i] = g.cone;
      bunch[i] = Math.max(0, 0.92 - g.w);
      if (h > 0) {
        at[o + 2] = Math.max(at[o + 2], (6 * k + Math.abs(side[o + 2]) * half) * h + at[o + 2] * (1 - h));
        // It stops softly before the man's shoulder and before the words.
        const soft = 14 * k;
        const low = smoothstep(seat.words - 170 * k, seat.words, at[o + 1]);
        const left = lo * low + (lo - 66 * k) * (1 - low);
        const over = at[o] - (hi - soft);
        if (over > 0) at[o] = hi - soft + soft * Math.tanh(over / soft);
        const under = left + soft - at[o];
        if (under > 0 && !seat.short) at[o] = left + soft - soft * Math.tanh(under / soft);
      }
    }
    this.marks = [lengthTo(way, KNOB.wrap - 1), tip];
    if (this.blend > 0) {
      // The loop stays where it is: only what comes after it finds its new place.
      const [[w1, t1], [w0, t0]] = [this.marks, this.before];
      for (let i = 0; i < NODES; i++) {
        const q = i * d;
        const n = ((q < w1 ? (q * w0) / w1 : w0 + ((q - w1) / (t1 - w1)) * (t0 - w0)) / t0) * (NODES - 1);
        const m = Math.min(NODES - 2, Math.floor(n));
        [at, side, wide, cone, bunch].forEach((now, which) => {
          const [old, size] = [this.old[which], which < 2 ? 3 : 1];
          for (let c = 0; c < size; c++) now[i * size + c] += (old[m * size + c] + (old[m * size + size + c] - old[m * size + c]) * (n - m) - now[i * size + c]) * this.blend;
        });
      }
    }
    // The end lags behind the hand that leads it.
    const lead = g.p[0];
    const by = Number.isFinite(this.head) && this.blend === 0 ? clamp((lead - this.head) / k, -14, 14) : 0;
    this.head = lead;
    if (Math.abs(by) > 0.01 && this.made < 3) for (let i = 0; i < LINKS; i++) this.turn[0].v[i] -= by * 0.07 * (i / LINKS);
  }

  /** The hand takes the silk along: css px it went, and where. Returns how much of it was there. */
  drag(x: number, y: number, dx: number, dy: number, r: number): number {
    const { at, hang, off, offV, seat } = this;
    let [most, here, heavy] = [0, 0, 0];
    for (let i = 0; i < NODES; i++) {
      const d = ((at[i * 3] - x) ** 2 + (at[i * 3 + 1] - y) ** 2) / (r * r);
      if (d >= 1) continue;
      const by = (1 - d) ** 2;
      most = Math.max(most, by);
      if (hang[i] < 0.5) {
        off[i * 2] += dx * by * 0.6;
        off[i * 2 + 1] += dy * by * 0.6;
        offV[i * 2] += dx * by * 2;
        offV[i * 2 + 1] += dy * by * 2;
      } else {
        here += by * i;
        heavy += by;
      }
    }
    if (heavy > 0) {
      // What is above the hand leans with it, what is below trails.
      const first = hang.findIndex((h) => h > 0.5);
      const p = clamp((here / heavy - first) / (NODES - first), 0.05, 1);
      const much = Math.min(1, heavy);
      const [aside, near, about] = this.turn;
      for (let i = 0; i < LINKS; i++) {
        const u = i / (LINKS - 1);
        const [up, down] = [Math.exp(-(((u - p * 0.45) / 0.34) ** 2)), Math.exp(-(((u - p - 0.32) / 0.3) ** 2))];
        aside.v[i] += (dx / seat.k) * 0.085 * much * (up - 0.55 * down);
        near.v[i] += ((Math.abs(dx) + Math.abs(dy) - dy) / seat.k) * 0.034 * much * up;
        about.v[i] += (dx / seat.k) * 0.07 * much * u;
      }
    }
    this.moving = true;
    return most;
  }

  /** A blow for the whole end: aside, towards us, about itself (radians a second at the tip). */
  push(aside: number, near: number, about = 0): void {
    for (let i = 0; i < LINKS; i++) {
      const u = i / (LINKS - 1);
      this.turn[0].v[i] += aside * (0.35 + 0.65 * u);
      this.turn[1].v[i] += near * Math.sin(Math.PI * (0.2 + 0.75 * u));
      this.turn[2].v[i] += about * u * u;
    }
    this.moving = true;
  }

  step(dt: number): void {
    this.owed = Math.min(this.owed + dt, STEP * 7);
    let most = 0;
    for (; this.owed >= STEP; this.owed -= STEP) most = this.once();
    this.lay();
    this.moving = most > 0.004;
    if (!this.moving) {
      for (const t of this.turn) { t.a.fill(0); t.v.fill(0); }
      this.off.fill(0);
      this.offV.fill(0);
    }
  }

  private once(): number {
    let most = 0;
    const [h2, limit] = [STEP * STEP, [0.42, 0.62, 2.9]];
    this.turn.forEach(({ a, v }, which) => {
      const [spring, slow] = which === 2 ? [24, 5.2] : [46, 5];
      for (let i = 0; i < LINKS; i++) {
        const [l, r] = [i ? i - 1 : 0, Math.min(LINKS - 1, i + 1)];
        v[i] += ((a[l] + a[r] - 2 * a[i]) * 0.42) / h2 * STEP - (a[i] * spring + v[i] * slow) * STEP;
        // Towards the wall there is no way.
        if (which === 1 && a[i] < 0) v[i] -= a[i] * 160 * STEP + v[i] * 12 * STEP;
      }
      // Stiff cloth: neighbours never go different ways.
      for (let twice = 0; twice < 2; twice++) {
        let before = v[0];
        for (let i = 1; i < LINKS - 1; i++) {
          const now = v[i];
          v[i] += (before + v[i + 1] - 2 * now) * 0.24;
          before = now;
        }
      }
      for (let i = 0; i < LINKS; i++) {
        a[i] += v[i] * STEP;
        const top = limit[which];
        if (Math.abs(a[i]) > top) [a[i], v[i]] = [Math.sign(a[i]) * top, v[i] * 0.6];
        most = Math.max(most, Math.abs(a[i]), Math.abs(v[i]) * 0.1);
      }
    });
    const { off, offV } = this;
    let far = 0;
    for (let i = 0; i < NODES * 2; i++) offV[i] -= (off[i] * 85 + offV[i] * 13) * STEP;
    for (let i = 2; i < NODES * 2 - 2; i++) offV[i] += (offV[i - 2] + offV[i + 2] - 2 * offV[i]) * 0.2;
    for (let i = 0; i < NODES * 2; i++) {
      off[i] = (off[i] + offV[i] * STEP) * 0.968;
      far = Math.max(far, Math.abs(off[i]) + Math.abs(offV[i]) * 0.1);
    }
    return Math.max(most, far * 0.03);
  }

  /** The folded band: a face, a back with its seam, two edges as thick as the cloth; padded only where it is the knot. */
  points(): Float32Array<ArrayBuffer> {
    const { at, side, wide, silk, out: P } = this;
    const { k } = this.seat;
    const kx = this.seat.x + this.sway[0];
    const drop = this.seat.drop;
    const [open, thick] = [openness(this), 2.1 * k];
    const neat = this.seat.y + this.sway[1] + 34 * k;
    const high = new Float32Array(FACE);
    const swing = Math.min(1, Math.abs(this.turn[1].a[LINKS >> 1]) * 2.4 + Math.abs(this.turn[0].a[LINKS >> 1]) * 1.6);
    for (let i = 0; i < NODES; i++) {
      const o = i * 3;
      const [a, b] = [Math.max(0, i - 1) * 3, Math.min(NODES - 1, i + 1) * 3];
      let [tx, ty, tz] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
      const l = Math.hypot(tx, ty, tz) || 1;
      [tx, ty, tz] = [tx / l, ty / l, tz / l];
      const dot = side[o] * tx + side[o + 1] * ty + side[o + 2] * tz;
      let [sx, sy, sz] = [side[o] - dot * tx, side[o + 1] - dot * ty, side[o + 2] - dot * tz];
      const m = Math.hypot(sx, sy, sz) || 1;
      [sx, sy, sz] = [sx / m, sy / m, sz / m];
      const [nx, ny, nz] = [sy * tz - sz * ty, sz * tx - sx * tz, sx * ty - sy * tx];
      const [half, squeeze, h] = [wide[i], this.bunch[i], this.hang[i]];
      const inKnot = Math.min(1, this.cone[i] * 5 + squeeze * 5);
      const below = (at[o + 1] - neat) / k;
      const dimple = (1 - open) * (this.made >= 5 ? 1 : 0) * 22 * k * smoothstep(-26, 8, below) * (1 - smoothstep(20, 190, below)) * (silk[i] > this.all - drop + 10 * k ? 1 : 0);
      const belly = Math.min(3 * k + 10 * k * inKnot, half * 0.24);
      const along = silk[i] / k;
      for (let j = 0; j < FACE; j++) {
        const v = (j / (FACE - 1)) * 2 - 1;
        const e = v * v;
        let up = belly * (1 - 0.75 * e - 0.25 * e * e * e) - dimple * Math.exp(-e / 0.05) + dimple * 0.36 * Math.exp(-((Math.abs(v) - 0.52) ** 2) / 0.05);
        up += squeeze * (silk[i] > this.all - drop - 10 * k ? 14 : 6) * k * Math.cos(v * 7.5 + 0.6) * (1 - e * e) * (this.cone[i] > 0.05 ? 0.22 : 1);
        // Long soft folds while it swings.
        up += h * swing * 7 * k * Math.sin(v * 3.6 + along * 0.012 + 0.8) * (1 - e * 0.5);
        high[j] = up;
      }
      const rim = Math.min(thick, half * 0.5);
      for (let j = 0; j < ROUND; j++) {
        // Face left to right, right edge, back right to left, left edge.
        const kind = j < FACE ? 0 : j < FACE + 2 ? 1 : j < FACE * 2 + 2 ? 2 : 3;
        const n = kind === 0 ? j : kind === 1 ? FACE - 1 : kind === 2 ? FACE * 2 + 1 - j : 0;
        const v = (n / (FACE - 1)) * 2 - 1;
        const face = kind === 0 || (kind === 1 && j === FACE) || (kind === 3 && j === ROUND - 1);
        const up = high[n] + (face ? rim : -rim);
        const c = (i * ROUND + j) * CORNER;
        const cone = 1 + this.cone[i] * v;
        const x = at[o] + sx * v * half + nx * up;
        P[c] = kx + (x - kx) * (this.cone[i] > 0.01 ? cone : 1);
        P[c + 1] = at[o + 1] + sy * v * half + ny * up;
        P[c + 2] = at[o + 2] + sz * v * half + nz * up - this.cone[i] * v * 26 * k;
        P[c + 6] = kind === 0 ? v : kind === 2 ? 4 + v : 8;
        P[c + 7] = squeeze;
        P[c + 8] = along;
        P[c + 9] = (v * this.full[i]) / k;
        P[c + 10] = 0;
        if (kind === 1 || kind === 3) {
          const w = kind === 1 ? 1 : -1;
          [P[c + 3], P[c + 4], P[c + 5]] = [sx * w, sy * w, sz * w];
        }
      }
    }
    for (let i = 0; i < NODES; i++) for (let j = 0; j < ROUND; j++) {
      const back = j >= FACE + 2;
      const [first, last] = back ? [FACE + 2, FACE * 2 + 1] : [0, FACE - 1];
      if (j < first || j > last) continue;
      const c = (i * ROUND + j) * CORNER;
      const [a, b] = [(Math.max(0, i - 1) * ROUND + j) * CORNER, (Math.min(NODES - 1, i + 1) * ROUND + j) * CORNER];
      const [e, f] = [(i * ROUND + Math.max(first, j - 1)) * CORNER, (i * ROUND + Math.min(last, j + 1)) * CORNER];
      const [tx, ty, tz] = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]];
      const [sx, sy, sz] = [P[f] - P[e], P[f + 1] - P[e + 1], P[f + 2] - P[e + 2]];
      const [nx, ny, nz] = [sy * tz - sz * ty, sz * tx - sx * tz, sx * ty - sy * tx];
      const l = Math.hypot(nx, ny, nz) || 1;
      [P[c + 3], P[c + 4], P[c + 5]] = [nx / l, ny / l, nz / l];
    }
    return P;
  }
}
