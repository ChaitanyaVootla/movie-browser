/**
 * The dominoes as a sum of tipping angles (pure). They stand like bricks: each one that falls away from us hits two in the next
 * row, so the chain opens a V by itself. Lengths are in domino heights, screen places in css px.
 */

/** Width, thickness, and the way from one to the next: along a row, and from row to row. The shader uses the same numbers. */
export const DOMINO = { wide: 0.5, thick: 0.13, pitch: 0.585, step: 0.56 } as const;
/** Lying, each leans on the next one. */
export const REST = Math.acos(DOMINO.thick / DOMINO.step);
export const LETTERS = 12;

const STAND = 0;
const FALL = 1;
const LIE = 2;
const RISE = 3;
const DT = 1 / 120;
const FREE = DOMINO.step - DOMINO.thick;

/** Where the camera is: foot of the picture's middle (x), horizon (y), focal length in px, height above the floor. */
export interface Camera {
  x: number;
  y: number;
  far: number;
  high: number;
}
export interface Grid {
  left: number;
  near: number;
  cols: number;
  rows: number;
}
/** How long a cell lies: seconds from now until it stands up again. */
export type Lies = (i: number) => number;

export class Chain {
  readonly angle: Float32Array;
  /** Screen place of every domino's middle, css px. */
  readonly sx: Float32Array;
  readonly sy: Float32Array;
  private readonly speed: Float32Array;
  private readonly state: Uint8Array;
  private readonly wait: Float32Array;
  private readonly quick: Float32Array;
  private readonly lies: (Lies | null)[];
  private owed = 0;

  constructor(readonly cam: Camera, readonly grid: Grid) {
    const n = grid.cols * grid.rows;
    [this.angle, this.sx, this.sy, this.speed, this.wait, this.quick] = [0, 0, 0, 0, 0, 0].map(() => new Float32Array(n)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    this.state = new Uint8Array(n);
    this.lies = new Array<Lies | null>(n).fill(null);
    for (let k = 0; k < grid.rows; k++) {
      const z = grid.near + k * DOMINO.step;
      for (let j = 0; j < grid.cols; j++) {
        const i = k * grid.cols + j;
        this.sx[i] = cam.x + (cam.far * (grid.left + (j + 0.5 + 0.5 * (k & 1)) * DOMINO.pitch)) / z;
        this.sy[i] = cam.y + (cam.far * (cam.high - 0.5)) / z;
      }
    }
  }

  row(i: number): number {
    return Math.floor(i / this.grid.cols);
  }
  standing(i: number): boolean {
    return this.state[i] === STAND;
  }

  /** The domino at a place on the screen, or the nearest one. */
  at(x: number, y: number): number {
    const { cam, grid } = this;
    const z = (cam.far * (cam.high - 0.5)) / Math.max(1, y - cam.y);
    const k = Math.min(grid.rows - 1, Math.max(0, Math.round((z - grid.near) / DOMINO.step)));
    const zk = grid.near + k * DOMINO.step;
    const j = Math.round((((x - cam.x) * zk) / cam.far - grid.left) / DOMINO.pitch - 0.5 - 0.5 * (k & 1));
    return k * grid.cols + Math.min(grid.cols - 1, Math.max(0, j));
  }

  /** Pushes one over. One that lies jumps up first, so that a push always shows. */
  tip(i: number, lies: Lies): void {
    if (this.state[i] === LIE) return this.up(i, 0);
    if (this.state[i] !== STAND) return;
    this.state[i] = FALL;
    this.angle[i] = Math.max(this.angle[i], 0.05);
    this.speed[i] = 9;
    this.lies[i] = lies;
  }

  /** Lets one stand up after `wait` s, in `quick` s. */
  up(i: number, wait: number, quick = 0.24): void {
    if (this.state[i] !== LIE && this.state[i] !== FALL) return;
    this.state[i] = LIE;
    this.wait[i] = wait;
    this.quick[i] = quick;
  }

  /** True while anything moves or waits to. */
  step(dt: number): boolean {
    this.owed = Math.min(0.1, this.owed + dt);
    let busy = false;
    while (this.owed >= DT) {
      this.owed -= DT;
      busy = this.tick();
    }
    return busy || this.state.some((s) => s !== STAND);
  }

  private tick(): boolean {
    const { angle, speed, state, wait, quick, grid } = this;
    const { cols, rows } = grid;
    let busy = false;
    for (let i = 0; i < angle.length; i++) {
      const s = state[i];
      if (s === STAND) continue;
      busy = true;
      if (s === LIE) {
        if ((wait[i] -= DT) > 0) continue;
        state[i] = RISE;
        wait[i] = 0;
        // What it leans on has to be passed: it starts from where it is.
        speed[i] = angle[i];
      }
      if (state[i] === RISE) {
        const t = Math.min(1, (wait[i] += DT / quick[i]));
        // It swings a little too far and comes back.
        const back = 1 - (1 - t) ** 3 * (1 + 1.2 * t) + 0.07 * Math.sin(Math.PI * t) * t * 2;
        angle[i] = speed[i] * (1 - back);
        if (t >= 1) {
          angle[i] = 0;
          state[i] = STAND;
        }
        continue;
      }
      speed[i] = Math.min(15, speed[i] + 90 * Math.sin(angle[i]) * DT);
      angle[i] += speed[i] * DT;
      if (angle[i] >= REST) {
        angle[i] = REST;
        state[i] = LIE;
        wait[i] = this.lies[i]?.(i) ?? 1.5;
        quick[i] = 0.5;
      }
      // Its head meets the two in the next row and takes them along.
      const k = (i - (i % cols)) / cols;
      if (k + 1 >= rows) continue;
      const push = Math.atan2(Math.sin(angle[i]) - FREE, Math.max(0.02, Math.cos(angle[i])));
      if (push <= 0) continue;
      const j = (i % cols) + (k & 1);
      for (const c of [j - 1, j]) {
        if (c < 0 || c >= cols) continue;
        const o = (k + 1) * cols + c;
        if (state[o] !== STAND && state[o] !== FALL) continue;
        if (state[o] === STAND) {
          state[o] = FALL;
          speed[o] = 11;
          this.lies[o] = this.lies[i];
        }
        angle[o] = Math.max(angle[o], Math.min(REST - 0.001, push));
      }
    }
    return busy;
  }
}
