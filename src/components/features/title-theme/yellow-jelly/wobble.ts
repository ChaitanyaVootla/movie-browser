import { clamp } from "../kit/geometry";

export const COLS = 8;
export const ROWS = 6;
const TAU = Math.PI * 2;
const STEP_S = 1 / 120;
/** How fast it swings by itself, a second: soft at the top, stuck to the floor at the bottom. */
const TOP_HZ = 1.8;
const FOOT_HZ = 6;
/** How firmly neighbours hold each other: that is how fast a wave runs through the letters. */
const HOLD = (TAU * 7) ** 2;
const DAMPING = 2.6;

/** Jelly as a mesh of COLS x ROWS points on springs. Lengths in css px; row 0 is the top, y goes down. */
export class Wobble {
  readonly x = new Float32Array(COLS * ROWS);
  readonly y = new Float32Array(COLS * ROWS);
  private readonly vx = new Float32Array(COLS * ROWS);
  private readonly vy = new Float32Array(COLS * ROWS);
  private rest = 0;
  /** The hand holds it for this long yet, s: the springs give way as long as it pulls. */
  private held = 0;
  private moves = false;

  constructor(
    private readonly box: { left: number; top: number; width: number; height: number },
    private readonly most: number,
  ) {}

  /** Calls `run` for every point with how near it is to px, py (1 there, 0 far away). */
  private around(px: number, py: number, reach: number, run: (i: number, near: number, dx: number, dy: number) => void): void {
    for (let i = 0; i < COLS * ROWS; i++) {
      const dx = this.box.left + ((i % COLS) / (COLS - 1)) * this.box.width - px;
      const dy = this.box.top + (Math.floor(i / COLS) / (ROWS - 1)) * this.box.height - py;
      run(i, Math.exp(-(dx * dx + dy * dy) / (reach * reach)), dx, dy);
    }
    this.moves = true;
  }

  /** A blow with this speed, px/s, that way. */
  hit(px: number, py: number, vx: number, vy: number, reach: number): void {
    this.around(px, py, reach, (i, near) => {
      this.vx[i] += vx * near;
      this.vy[i] += vy * near;
    });
  }

  /** A slap from the front: everything flies away from there. */
  burst(px: number, py: number, speed: number, reach: number): void {
    this.around(px, py, reach, (i, near, dx, dy) => {
      const far = Math.max(1, Math.hypot(dx, dy));
      this.vx[i] += (dx / far) * speed * near;
      this.vy[i] += (dy / far) * speed * near;
    });
  }

  /** The hand takes it along. */
  pull(px: number, py: number, dx: number, dy: number, reach: number): void {
    this.around(px, py, reach, (i, near) => {
      this.x[i] += dx * near;
      this.y[i] += dy * near;
      this.vx[i] *= 1 - 0.5 * near;
      this.vy[i] *= 1 - 0.5 * near;
    });
    this.held = 0.1;
  }

  /** It lands on the floor: the higher a point, the further it sinks; wide at the foot. */
  land(speed: number): void {
    for (let i = 0; i < COLS * ROWS; i++) {
      const up = 1 - Math.floor(i / COLS) / (ROWS - 1);
      this.vy[i] += speed * up;
      this.vx[i] += speed * 0.7 * ((i % COLS) / (COLS - 1) - 0.5) * (1 - 0.6 * up);
    }
    this.moves = true;
  }

  /** One frame. True as long as anything still moves. */
  step(dt: number): boolean {
    if (!this.moves) return false;
    this.rest = Math.min(this.rest + dt, 0.1);
    while (this.rest >= STEP_S) {
      this.rest -= STEP_S;
      this.tick();
    }
    let far = 0;
    for (let i = 0; i < COLS * ROWS; i++) far = Math.max(far, Math.abs(this.x[i]), Math.abs(this.y[i]), Math.abs(this.vx[i]) / 14, Math.abs(this.vy[i]) / 14);
    if (far < 0.3) {
      for (const list of [this.x, this.y, this.vx, this.vy]) list.fill(0);
      this.moves = false;
    }
    return this.moves;
  }

  private tick(): void {
    const { x, y, vx, vy } = this;
    const wide = this.box.width / (COLS - 1);
    this.held = Math.max(0, this.held - STEP_S);
    const give = this.held > 0 ? 0.12 : 1;
    for (let r = 0; r < ROWS; r++) {
      const down = r / (ROWS - 1);
      const own = (TAU * (TOP_HZ + (FOOT_HZ - TOP_HZ) * down * down)) ** 2 * give;
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const left = c ? i - 1 : i;
        const right = c < COLS - 1 ? i + 1 : i;
        const above = r ? i - COLS : i;
        const below = r < ROWS - 1 ? i + COLS : i;
        // Pressed together from the sides it has to go up: jelly keeps its volume.
        const squeeze = (x[right] - x[left]) / (Math.max(1, right - left) * wide);
        const goal = squeeze * (1 - down) * this.box.height * 0.45;
        vx[i] += ((x[left] + x[right] + x[above] + x[below] - 4 * x[i]) * HOLD * 0.25 * give - own * x[i] - 2 * DAMPING * vx[i]) * STEP_S;
        vy[i] += ((y[left] + y[right] + y[above] + y[below] - 4 * y[i]) * HOLD * 0.25 * give - own * (y[i] - goal) - 2 * DAMPING * vy[i]) * STEP_S;
      }
    }
    for (let i = 0; i < COLS * ROWS; i++) {
      x[i] = clamp(x[i] + vx[i] * STEP_S, -this.most, this.most);
      y[i] = clamp(y[i] + vy[i] * STEP_S, -this.most, this.most);
    }
  }
}
