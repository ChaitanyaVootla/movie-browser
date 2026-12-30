/**
 * One letter as a piece of rubber: a coarse grid of nodes, solved implicitly with a matrix that is factored once
 * (projective dynamics). Every cell wants its own shape back, turned as it may be, and keeps its volume: pulled long
 * it gets thin, squashed it bulges. Pure. Units: a pixel of the logo at 500 px wide; the ground is y = 0, up is negative.
 */

/** One step, in seconds. */
export const STEP = 1 / 120;
/** How much a cell cares for its area against its shape. */
const KEEP = 4;
const FOOT_HOLD = 4e8;
/** Fingers that hold: what is between them goes where they go and keeps its own size. */
const GRIP = 1.2e9;
const FINGERS = 12;
/** Rubber near the fingers and near the ground gives less than what is between: there it necks. */
const NEAR_HAND = 5;
const NEAR_GROUND = 4;
/** What is pressed out round the fingers, and round the middle of a letter that is squashed. */
const BULGE = 0.35;
const BARREL = 0.7;
/** How freely a stem gets a waist: a wide and a narrow end of one cell are no bend. */
const WAIST = 0.985;

export interface Lattice {
  /** Rest position of the nodes, row by row. */
  x: Float64Array;
  y: Float64Array;
  /** Four nodes a cell: top left, top right, bottom right, bottom left. */
  cells: Uint16Array;
  /** Share of a cell that is rubber, and how stiff it is against the thickest part. */
  fill: Float64Array;
  stiff: Float64Array;
  hx: number;
  hy: number;
  /** Nodes that stand on the ground. */
  feet: Uint16Array;
}

export interface Grab {
  /** Where the hand is, and the place in the letter at rest that it holds. */
  x: number;
  y: number;
  ox: number;
  oy: number;
}

export interface BodyOptions {
  /** Stiffness of the rubber. */
  tough: number;
  /** How much more it minds being bent than being stretched: heavy pieces swing fast and still take a dent. */
  spine: number;
  /** What a swing loses, per second. */
  calm: number;
  /** Rounds of the solver a step: a slender, bent piece needs more, or it comes out softer than it is. */
  rounds: number;
}
export const RUBBER: BodyOptions = { tough: 3.4e6, spine: 240, calm: 3, rounds: 2 };

export class Body {
  readonly n: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  readonly mass: Float64Array;
  /** How thin the skin is: 1 at rest, less where it is stretched. */
  readonly thick: Float32Array;
  /** What pushes a node this step, as a shift; cleared by it. */
  readonly pushX: Float64Array;
  readonly pushY: Float64Array;
  /** Where the feet stand, against their place at rest. */
  footX = 0;
  footY = 0;
  held = true;
  awake = false;
  /** The directions the grid runs in at every node, for a smooth skin: along a row, down a column. */
  readonly run: Float32Array;
  totalMass = 0;
  /** Mass times height at rest. */
  private middle = 0;
  private readonly band: number;
  private readonly tight: Float64Array;
  private readonly loose: Float64Array;
  private readonly bx: Float64Array;
  private readonly by: Float64Array;
  private readonly sx: Float64Array;
  private readonly sy: Float64Array;
  private readonly wantX: Float64Array;
  private readonly wantY: Float64Array;
  private readonly share: Float32Array;
  private readonly wCell: Float64Array;
  private readonly wOwn: Float64Array;
  /** Left, right, upper and lower neighbour of a node; the node itself where there is none. */
  private readonly beside: Uint16Array;
  private readonly swell: Float64Array;
  private readonly gripped: Float64Array;
  private readonly fingers: Float64Array;
  private inHand: Float64Array | null = null;
  private grab: Grab | null = null;
  /** 1 while it is pulled long: then it thins in depth too, and keeps more of its width. */
  private taut = 0;
  /** How much shorter it is than at rest, and how long it was free to get a waist or a belly. */
  private squat = 0;
  private slack = 0;
  /** For every cell how much it belongs to an upright stem (1) or to an arm (0). */
  private readonly upright: Float64Array;
  private readonly twist: number;

  constructor(readonly at: Lattice, private readonly opt: BodyOptions = RUBBER) {
    const n = (this.n = at.x.length);
    const f = () => new Float64Array(n);
    this.x = Float64Array.from(at.x);
    this.y = Float64Array.from(at.y);
    [this.vx, this.vy, this.mass, this.pushX, this.pushY, this.bx, this.by, this.sx, this.sy, this.wantX, this.wantY] = Array.from({ length: 11 }, f);
    this.thick = new Float32Array(n).fill(1);
    this.share = new Float32Array(n);
    this.run = new Float32Array(n * 4);
    this.beside = Uint16Array.from({ length: n * 4 }, (_, i) => i >> 2);
    const { cells, fill, stiff, hx, hy } = at;
    const count = fill.length;
    [this.wCell, this.wOwn, this.swell, this.gripped] = Array.from({ length: 4 }, () => new Float64Array(count));
    this.fingers = f();
    this.swell.fill(1);
    let band = 1;
    for (let c = 0; c < count; c++) {
      this.wCell[c] = this.wOwn[c] = opt.tough * stiff[c] * fill[c] * hx * hy * (1 + KEEP);
      const [p, q, s, t] = cells.subarray(c * 4, c * 4 + 4);
      for (const [i, side, j] of [[p, 1, q], [q, 0, p], [t, 1, s], [s, 0, t], [p, 3, t], [t, 2, p], [q, 3, s], [s, 2, q]]) this.beside[i * 4 + side] = j;
      for (let i = 0; i < 4; i++) {
        this.mass[cells[c * 4 + i]] += (fill[c] * hx * hy) / 4;
        this.share[cells[c * 4 + i]] += fill[c];
        for (let j = 0; j < 4; j++) band = Math.max(band, cells[c * 4 + i] - cells[c * 4 + j]);
      }
    }
    this.mass.forEach((m, i) => {
      this.totalMass += m;
      this.middle += m * at.y[i];
    });
    this.band = band;
    this.twist = (opt.spine / 12) * (1 / (hx * hx) + 1 / (hy * hy));
    const run = (i: number, side: number): number => {
      let k = 0;
      for (let j = i; this.beside[j * 4 + side] !== j; j = this.beside[j * 4 + side]) k++;
      return k;
    };
    this.upright = Float64Array.from({ length: count }, (_, c) => {
      const [i, j] = [cells[c * 4], cells[c * 4 + 2]];
      const [wide, high] = [(run(i, 0) + run(i, 1) + run(j, 0) + run(j, 1)) * hx, (run(i, 2) + run(i, 3) + run(j, 2) + run(j, 3)) * hy];
      return Math.max(0, Math.min(1, (high / (wide + high) - 0.3) / 0.4));
    });
    this.tight = this.factor(true);
    this.loose = this.factor(false);
    this.bend();
  }

  /** The system's matrix as L·Lᵀ, only its band. */
  private factor(standing: boolean): Float64Array {
    const { n, band, at } = this;
    const w = band + 1;
    const a = new Float64Array(n * w);
    const add = (i: number, j: number, v: number) => {
      if (j <= i) a[i * w + (i - j)] += v;
    };
    for (let i = 0; i < n; i++) add(i, i, this.mass[i] / (STEP * STEP));
    if (standing) for (const i of at.feet) add(i, i, FOOT_HOLD);
    if (this.grab) for (let i = 0; i < n; i++) add(i, i, this.fingers[i]);
    const [gx, gy] = [0.5 / at.hx, 0.5 / at.hy];
    const [X, Y, T] = [[-gx, gx, gx, -gx], [-gy, -gy, gy, gy], [1, -1, 1, -1]];
    for (let c = 0; c < this.wCell.length; c++) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(at.cells[c * 4 + i], at.cells[c * 4 + j], this.wCell[c] * (X[i] * X[j] + Y[i] * Y[j] + this.twist * T[i] * T[j]));
    }
    for (let i = 0; i < n; i++) {
      for (let j = Math.max(0, i - band); j <= i; j++) {
        let s = a[i * w + (i - j)];
        for (let k = Math.max(0, i - band, j - band); k < j; k++) s -= a[i * w + (i - k)] * a[j * w + (j - k)];
        a[i * w + (i - j)] = i === j ? 1 / Math.sqrt(s) : s * a[j * w];
      }
    }
    return a;
  }
  /** Both directions in one pass: this is where all the time goes. */
  private solve(b: Float64Array, d: Float64Array): void {
    const { n, band } = this;
    const a = this.inHand ?? (this.held ? this.tight : this.loose);
    const w = band + 1;
    for (let i = 0; i < n; i++) {
      let s = b[i];
      let t = d[i];
      const r = i * w + i;
      for (let k = i > band ? i - band : 0; k < i; k++) {
        const m = a[r - k];
        s -= m * b[k];
        t -= m * d[k];
      }
      b[i] = s * a[r - i];
      d[i] = t * a[r - i];
    }
    for (let i = n - 1; i >= 0; i--) {
      const r = i * w + i;
      const v = (b[i] *= a[r - i]);
      const u = (d[i] *= a[r - i]);
      for (let k = i > band ? i - band : 0; k < i; k++) {
        const m = a[r - k];
        b[k] -= m * v;
        d[k] -= m * u;
      }
    }
  }

  /** Takes hold of the rubber round a point; the hand then goes where `x` and `y` say. */
  hold(g: Grab | null): void {
    const had = this.grab !== null;
    this.grab = g;
    this.inHand = null;
    const { x, y, cells, hx, hy } = this.at;
    if (!g) {
      if (!had) return;
      this.wCell.set(this.wOwn);
      this.swell.fill(1);
      return;
    }
    this.awake = true;
    // What is held low has little rubber to stretch: the grip and the stiff ends are smaller there.
    const wide = Math.min(FINGERS, 4 - g.oy * 0.12);
    for (let i = 0; i < this.n; i++) {
      const w = Math.exp(-((x[i] - g.ox) ** 2 + (y[i] - g.oy) ** 2) / (wide * wide));
      this.fingers[i] = w > 0.12 ? GRIP * w * w : 0;
    }
    const [hand, ground] = [Math.min(13, 6 - g.oy * 0.18), Math.min(16, 5 - g.oy * 0.2)];
    for (let c = 0; c < this.wCell.length; c++) {
      const [cx, cy] = [x[cells[c * 4]] + hx / 2, y[cells[c * 4]] + hy / 2];
      const near = Math.exp(-((cx - g.ox) ** 2 + (cy - g.oy) ** 2) / (hand * hand));
      this.gripped[c] = near;
      this.wCell[c] = this.wOwn[c] * (1 + NEAR_HAND * near + (this.held ? NEAR_GROUND * Math.exp(-((cy / ground) ** 2)) : 0));
    }
    this.inHand = this.factor(this.held);
  }
  /** Lets the feet go, or sets them down where they are. */
  stand(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    if (this.grab) this.hold(this.grab);
  }

  /** `ax`, `ay` pull at every node; `lean` (sideways) and `press` (down) grow with the height. */
  step(ax: number, ay: number, lean = 0, press = 0): void {
    const { n, x, y, vx, vy, bx, by, sx, sy, wantX, wantY, mass, at } = this;
    const keep = Math.exp(-this.opt.calm * STEP * (this.held ? 1 : 0.15));
    const hh = STEP * STEP;
    for (let i = 0; i < n; i++) {
      sx[i] = x[i] + vx[i] * keep * STEP + (ax - lean * at.y[i]) * hh + this.pushX[i];
      sy[i] = y[i] + vy[i] * keep * STEP + (ay - press * at.y[i]) * hh + this.pushY[i];
      this.pushX[i] = this.pushY[i] = 0;
    }
    this.pulls();
    let [px, py] = [sx, sy];
    for (let r = 0; r < this.opt.rounds; r++) {
      for (let i = 0; i < n; i++) {
        const w = mass[i] / hh;
        wantX[i] = w * sx[i];
        wantY[i] = w * sy[i];
      }
      if (this.held) {
        for (const i of at.feet) {
          wantX[i] += FOOT_HOLD * (at.x[i] + this.footX);
          wantY[i] += FOOT_HOLD * (at.y[i] + this.footY);
        }
      }
      if (this.grab) {
        const [dx, dy] = [this.grab.x - this.grab.ox, this.grab.y - this.grab.oy];
        for (let i = 0; i < n; i++) {
          wantX[i] += this.fingers[i] * (at.x[i] + dx);
          wantY[i] += this.fingers[i] * (at.y[i] + dy);
        }
      }
      this.cellsPull(px, py, wantX, wantY);
      bx.set(wantX);
      by.set(wantY);
      this.solve(bx, by);
      [px, py] = [bx, by];
    }
    for (let i = 0; i < n; i++) {
      vx[i] = (bx[i] - x[i]) / STEP;
      vy[i] = (by[i] - y[i]) / STEP;
      x[i] = bx[i];
      y[i] = by[i];
    }
  }

  /** How taut the hand makes it, how much is pressed out round the fingers, how squat it is. */
  private pulls(): void {
    const g = this.grab;
    const { y, mass } = this;
    let is = 0;
    for (let i = 0; i < mass.length; i++) is += mass[i] * y[i];
    this.squat = this.held ? Math.max(0, Math.min(0.5, 1 - (is - this.footY * this.totalMass) / this.middle)) : 0;
    this.slack = g || this.squat > 0.06 ? 1 : this.slack * 0.95;
    if (!g) {
      this.taut *= 0.9;
      return;
    }
    const long = this.held ? Math.hypot(g.x - g.ox - this.footX, g.y) / Math.max(8, -g.oy) - 1 : 0;
    this.taut += (Math.max(0, Math.min(1, long * 4)) - this.taut) * 0.2;
    const out = BULGE * Math.min(1, Math.hypot(g.x - g.ox, g.y - g.oy) / 30);
    for (let c = 0; c < this.swell.length; c++) this.swell[c] = 1 + out * this.gripped[c];
  }

  /** What every cell asks of its nodes: its shape back (turned), and its area. */
  private cellsPull(px: Float64Array, py: Float64Array, ox: Float64Array, oy: Float64Array): void {
    const { cells, hx, hy } = this.at;
    const { wCell, swell, upright, taut } = this;
    const gx = 0.5 / hx;
    const gy = 0.5 / hy;
    const share = 1 / (1 + KEEP);
    const belly = 1 + BARREL * this.squat;
    const loose = this.slack > 0.02 ? this.slack * WAIST * this.twist : 0;
    for (let c = 0, q = 0; c < wCell.length; c++, q += 4) {
      const a = cells[q];
      const b = cells[q + 1];
      const d = cells[q + 2];
      const e = cells[q + 3];
      const f00 = (px[b] + px[d] - px[a] - px[e]) * gx;
      const f10 = (py[b] + py[d] - py[a] - py[e]) * gx;
      const f01 = (px[d] + px[e] - px[a] - px[b]) * gy;
      const f11 = (py[d] + py[e] - py[a] - py[b]) * gy;
      const ca = f00 + f11;
      const sa = f10 - f01;
      const r = Math.sqrt(ca * ca + sa * sa) || 1;
      let t00 = ca / r;
      let t10 = sa / r;
      let t01 = -t10;
      let t11 = t00;
      const j = f00 * f11 - f01 * f10;
      if (j > 0.05) {
        const m = f00 * f00 + f10 * f10 + f01 * f01 + f11 * f11;
        let full = swell[c] * belly;
        if (taut > 0.01) full *= 1 + taut * (Math.max(1, (Math.sqrt(m + 2 * j) + Math.sqrt(Math.max(0, m - 2 * j))) / 2) ** 0.35 - 1);
        const t = (2 * (full - j)) / (m + Math.sqrt(Math.max(0, m * m + 4 * j * (full - j))));
        t00 = share * (t00 + KEEP * (f00 + t * f11));
        t10 = share * (t10 + KEEP * (f10 - t * f01));
        t01 = share * (t01 + KEEP * (f01 - t * f10));
        t11 = share * (t11 + KEEP * (f11 + t * f00));
      }
      const w = wCell[c];
      if (loose > 0) {
        // Across a stem (along the height of an arm) the cell may be wider at one end: only the bend is held.
        const hx2 = px[a] - px[b] + px[d] - px[e];
        const hy2 = py[a] - py[b] + py[d] - py[e];
        const up = upright[c];
        const m = (up * (hx2 * ca + hy2 * sa) * w * loose) / (r * r);
        const s = ((1 - up) * (hy2 * ca - hx2 * sa) * w * loose) / (r * r);
        const zx = m * ca - s * sa;
        const zy = m * sa + s * ca;
        ox[a] += zx;
        oy[a] += zy;
        ox[b] -= zx;
        oy[b] -= zy;
        ox[d] += zx;
        oy[d] += zy;
        ox[e] -= zx;
        oy[e] -= zy;
      }
      const ux = t00 * gx * w;
      const uy = t10 * gx * w;
      const wx = t01 * gy * w;
      const wy = t11 * gy * w;
      ox[a] -= ux + wx;
      oy[a] -= uy + wy;
      ox[b] += ux - wx;
      oy[b] += uy - wy;
      ox[d] += ux + wx;
      oy[d] += uy + wy;
      ox[e] += wx - ux;
      oy[e] += wy - uy;
    }
  }

  /** How thin the skin is at every node, for the eye. */
  thin(): void {
    const { cells, fill, hx, hy } = this.at;
    const { x, y, thick } = this;
    thick.fill(0);
    for (let c = 0, q = 0; c < fill.length; c++, q += 4) {
      const a = cells[q];
      const b = cells[q + 1];
      const d = cells[q + 2];
      const e = cells[q + 3];
      const [across, down] = [(x[b] + x[d] - x[a] - x[e]) ** 2 + (y[b] + y[d] - y[a] - y[e]) ** 2, (x[d] + x[e] - x[a] - x[b]) ** 2 + (y[d] + y[e] - y[a] - y[b]) ** 2];
      const long = Math.sqrt(Math.max(across / (hx * hx), down / (hy * hy))) / 2;
      const t = fill[c] / Math.max(0.6, long);
      thick[a] += t;
      thick[b] += t;
      thick[d] += t;
      thick[e] += t;
    }
    for (let i = 0; i < this.n; i++) thick[i] /= this.share[i] || 1;
  }

  /** The grid's directions: over a node they are the mean of both sides, so the skin has no kinks. */
  bend(): void {
    const { x, y, run, beside } = this;
    for (let i = 0, q = 0; i < this.n; i++, q += 4) {
      const l = beside[q];
      const r = beside[q + 1];
      const u = beside[q + 2];
      const d = beside[q + 3];
      const a = l === i || r === i ? 1 : 0.5;
      const b = u === i || d === i ? 1 : 0.5;
      run[q] = (x[r] - x[l]) * a;
      run[q + 1] = (y[r] - y[l]) * a;
      run[q + 2] = (x[d] - x[u]) * b;
      run[q + 3] = (y[d] - y[u]) * b;
    }
  }

  /** How far it is from its shape at rest, and how fast it goes. */
  unrest(): { off: number; speed: number } {
    const { x, y, vx, vy, at } = this;
    let off = 0;
    let speed = 0;
    for (let i = 0; i < this.n; i++) {
      off = Math.max(off, Math.abs(x[i] - at.x[i]), Math.abs(y[i] - at.y[i]));
      speed = Math.max(speed, Math.abs(vx[i]), Math.abs(vy[i]));
    }
    return { off, speed };
  }
  /** Exactly as it was moulded. */
  rest(): void {
    this.x.set(this.at.x);
    this.y.set(this.at.y);
    this.vx.fill(0);
    this.vy.fill(0);
    this.thick.fill(1);
    this.footX = this.footY = 0;
    this.taut = this.slack = this.squat = 0;
    this.stand(true);
    this.bend();
    this.awake = false;
  }
}
