/** Pure: how the hung cloth moves. Every valley is a chain of points that hangs, pulls its neighbours along and comes to rest. */
import { ROWS, type Cut } from "./folds";

const HANG = 5.2;
const TIGHT = 330;
const NEXT = 46;
const DRAG = 1.55;
/** Cloth rubs on cloth: slow and small movements die at once instead of ringing on. */
const RUB = 3.4;
const rub = (v: number) => DRAG + RUB / (1 + (v * v) / 60);
const STEP = 1 / 120;

export class Sway {
  readonly ux: Float32Array;
  readonly uz: Float32Array;
  readonly vx: Float32Array;
  readonly vz: Float32Array;
  readonly fx: Float32Array;
  readonly fz: Float32Array;
  /** How far the fringe hangs behind its hem, per valley. */
  readonly lag: Float32Array;
  private readonly lv: Float32Array;
  private left = 0;
  private awake = false;
  /** Goes up whenever the cloth has moved: who draws it need not look at it otherwise. */
  moves = 0;

  constructor(readonly cut: Cut) {
    const all = (cut.n + 1) * ROWS;
    const make = () => new Float32Array(all);
    [this.ux, this.uz, this.vx, this.vz, this.fx, this.fz] = [make(), make(), make(), make(), make(), make()];
    this.lag = new Float32Array(cut.n + 1);
    this.lv = new Float32Array(cut.n + 1);
  }

  /** A push with a soft edge round a place of the page: `wide` and `tall` px. */
  push(x: number, y: number, wide: number, tall: number, fx: number, fz: number): void {
    this.each(x, y, wide, tall, (k, w) => {
      this.fx[k] += fx * w;
      this.fz[k] += fz * w;
    });
  }
  /** What is near a place, with how near (0..1). */
  each(x: number, y: number, wide: number, tall: number, what: (k: number, near: number) => void): void {
    const { n, y: ys, x: xs } = this.cut;
    this.awake = true;
    for (let r = 1; r < ROWS; r++) {
      const dy = (ys[r] - y) / tall;
      if (dy * dy > 6) continue;
      for (let i = 0; i <= n; i++) {
        const k = i + r * (n + 1);
        const dx = (xs[k] + this.ux[k] - x) / wide;
        const d = dx * dx + dy * dy;
        if (d < 6) what(k, Math.exp(-d));
      }
    }
  }

  /** Moves on by `dt`; the pushes of this step are used up. Returns how lively it still is, about px/s. */
  step(dt: number): number {
    if (!this.awake) return 0;
    this.left = Math.min(this.left + dt, 0.06);
    let most = 0;
    while (this.left >= STEP) {
      this.left -= STEP;
      most = this.once(STEP);
      this.moves++;
      if (most < 0.05) this.awake = false;
    }
    if (dt > 0) {
      this.fx.fill(0);
      this.fz.fill(0);
    }
    return most;
  }

  private once(h: number): number {
    const { ux, uz, vx, vz, fx, fz } = this;
    const cols = this.cut.n + 1;
    let most = 0;
    for (let r = 1; r < ROWS; r++) {
      // Heavier towards the hem: the gold down there keeps it from fluttering.
      const free = r / (ROWS - 1);
      for (let i = 0; i < cols; i++) {
        const k = i + r * cols;
        const [a, b] = [k - cols, r < ROWS - 1 ? k + cols : k - cols];
        const l = i > 0 ? k - 1 : k;
        const m = i < cols - 1 ? k + 1 : k;
        const stay = i === 0 ? 14 : 1;
        vx[k] += (fx[k] - HANG * stay * ux[k] + TIGHT * free * (ux[a] + ux[b] - 2 * ux[k]) * (r < ROWS - 1 ? 1 : 0.5) + NEXT * (ux[l] + ux[m] - 2 * ux[k]) - rub(vx[k]) * vx[k]) * h;
        vz[k] += (fz[k] - HANG * 1.5 * uz[k] + TIGHT * free * (uz[a] + uz[b] - 2 * uz[k]) * (r < ROWS - 1 ? 1 : 0.5) + NEXT * (uz[l] + uz[m] - 2 * uz[k]) - rub(vz[k]) * 1.2 * vz[k]) * h;
      }
    }
    for (let k = cols; k < ux.length; k++) {
      ux[k] += vx[k] * h;
      uz[k] += vz[k] * h;
      most = Math.max(most, Math.abs(vx[k]) + Math.abs(ux[k]) * 1.4, Math.abs(vz[k]) + Math.abs(uz[k]) * 1.4);
    }
    const hem = (ROWS - 1) * cols;
    for (let i = 0; i < cols; i++) {
      this.lv[i] += (-95 * this.lag[i] - vx[hem + i] * 9 - 5.5 * this.lv[i]) * h;
      this.lag[i] += this.lv[i] * h;
      most = Math.max(most, Math.abs(this.lv[i]) + Math.abs(this.lag[i]));
    }
    return most;
  }

  rest(): void {
    for (const f of [this.ux, this.uz, this.vx, this.vz, this.fx, this.fz, this.lag, this.lv]) f.fill(0);
    this.left = 0;
    this.awake = false;
    this.moves++;
  }
}
