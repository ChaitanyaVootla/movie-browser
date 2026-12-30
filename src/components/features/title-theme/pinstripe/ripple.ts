/** Pure: the cloth as a skin that swings. Heights in css px (less than 0 = pressed in), one value a cell. */
export interface Press {
  x: number;
  y: number;
  radius: number;
  depth: number;
  /** How fast the cloth follows, 1/s. */
  speed: number;
}
const SPEED = 540;
const HOLD = 70;
const TIRE = 2.7;
/** How much of a cell a wave may cross in one step: from 0.7 on the reckoning blows up. */
const CROSS = 0.665;

export class Ripple {
  readonly z: Float32Array;
  private readonly v: Float32Array;
  readonly presses: Press[] = [];
  /** Nothing moves and nothing is pressed. */
  calm = true;

  constructor(readonly left: number, readonly top: number, readonly cell: number, readonly w: number, readonly h: number) {
    this.z = new Float32Array(w * h);
    this.v = new Float32Array(w * h);
  }
  private around(x: number, y: number, radius: number, each: (i: number, weight: number) => void): void {
    const [cx, cy, r] = [(x - this.left) / this.cell - 0.5, (y - this.top) / this.cell - 0.5, radius / this.cell];
    const far = r * 2.6;
    for (let j = Math.max(0, Math.ceil(cy - far)); j <= Math.min(this.h - 1, cy + far); j++)
      for (let i = Math.max(0, Math.ceil(cx - far)); i <= Math.min(this.w - 1, cx + far); i++) each(j * this.w + i, Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (r * r)));
  }
  /** A knock: speed in px/s at its middle. */
  knock(x: number, y: number, radius: number, speed: number): void {
    this.calm = false;
    this.around(x, y, radius, (i, k) => (this.v[i] += speed * k));
  }
  /** Pushes a ring out of the cloth, which then runs outwards. */
  ring(x: number, y: number, radius: number, wide: number, speed: number): void {
    this.calm = false;
    const [cx, cy] = [(x - this.left) / this.cell - 0.5, (y - this.top) / this.cell - 0.5];
    for (let j = 0, i = 0; j < this.h; j++) for (let k = 0; k < this.w; k++, i++) this.v[i] += speed * Math.exp(-(((Math.hypot(k - cx, j - cy) * this.cell - radius) / wide) ** 2));
  }
  step(dt: number): void {
    if (this.presses.length) this.calm = false;
    if (this.calm) return;
    const n = Math.max(1, Math.ceil((dt * SPEED) / (CROSS * this.cell)));
    for (let k = 0; k < n; k++) this.once(dt / n);
  }
  private once(t: number): void {
    const { z, v, w, h } = this;
    const c = (SPEED / this.cell) ** 2 * t;
    const keep = 1 - TIRE * t;
    const own = 4 * c + HOLD * t;
    for (let j = 0; j < h; j++) {
      const [up, down, a, b] = [j ? -w : 0, j < h - 1 ? w : 0, j * w, j * w + w - 1];
      v[a] = v[a] * keep + c * (z[a] + z[a + 1] + z[a + up] + z[a + down]) - own * z[a];
      for (let i = a + 1; i < b; i++) v[i] = v[i] * keep + c * (z[i - 1] + z[i + 1] + z[i + up] + z[i + down]) - own * z[i];
      v[b] = v[b] * keep + c * (z[b - 1] + z[b] + z[b + up] + z[b + down]) - own * z[b];
    }
    for (const p of this.presses) {
      const [pull, drag] = [p.speed * p.speed * t, 1.6 * p.speed * t];
      this.around(p.x, p.y, p.radius, (i, k) => (v[i] = (v[i] + k * pull * (p.depth * k - z[i])) / (1 + k * drag)));
    }
    let loud = this.presses.length > 0;
    for (let i = 0; i < z.length; i++) {
      const to = z[i] + v[i] * t;
      z[i] = to;
      if (!loud && (to > 0.1 || to < -0.1 || v[i] > 3 || v[i] < -3)) loud = true;
    }
    if (!loud) {
      z.fill(0);
      v.fill(0);
      this.calm = true;
    }
  }
}
