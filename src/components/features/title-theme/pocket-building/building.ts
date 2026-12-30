/** An office building the size of a hand-luggage case: its make, and how it rolls, tips and hops. Metres. */
import { clamp } from "../kit";
import { bone, Solid, type Three } from "../pay-phone/solid";

export const [CONCRETE, GLASS, METAL, RUBBER, HUB, TUBE, TAG, ROOF, PLINTH] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Turned a little, so that its right side shows. */
export const TURN = -0.5;
export const WHEEL = 0.042;
export const WHEELS: readonly Three[] = [[-0.165, WHEEL, 0.085], [0.165, WHEEL, 0.085], [-0.165, WHEEL, -0.085], [0.165, WHEEL, -0.085]];
export const [BAYS, FLOORS] = [5, 9];
const [W, D, LOW, FLOOR] = [0.205, 0.118, 0.115, 0.066];
const TOP = LOW + FLOORS * FLOOR;
const HANDLE = 5;

export function buildCase(): Solid {
  const s = new Solid();
  s.box([0, (LOW + TOP) / 2, 0], [W, (TOP - LOW) / 2, D], 0.001, GLASS);
  for (let j = 0; j <= FLOORS; j++) s.box([0, LOW + j * FLOOR, 0], [W + 0.013, 0.0062, D + 0.013], 0.0014, CONCRETE);
  for (let j = 0; j < FLOORS; j++) s.box([0, LOW + j * FLOOR + 0.014, 0], [W + 0.004, 0.0085, D + 0.004], 0.001, CONCRETE);
  for (const side of [-1, 1]) {
    for (let i = 1; i < BAYS; i++) s.box([-W + (i * 2 * W) / BAYS, (LOW + TOP) / 2, side * (D + 0.004)], [0.0048, (TOP - LOW) / 2, 0.0095], 0.0012, CONCRETE);
    for (let i = 1; i < 3; i++) s.box([side * (W + 0.004), (LOW + TOP) / 2, -D + (i * 2 * D) / 3], [0.0095, (TOP - LOW) / 2, 0.0048], 0.0012, CONCRETE);
    for (const z of [-1, 1]) {
      s.box([side * W, (LOW + TOP) / 2, z * D], [0.0145, (TOP - LOW) / 2, 0.0145], 0.002, CONCRETE);
      for (const y of [LOW - 0.012, TOP + 0.014]) s.box([side * (W + 0.006), y, z * (D + 0.006)], [0.021, 0.021, 0.021], 0.012, RUBBER);
    }
    // Parapet.
    s.box([side * (W + 0.006), TOP + 0.017, 0], [0.006, 0.013, D + 0.01], 0.0015, CONCRETE);
    s.box([0, TOP + 0.017, side * (D + 0.006)], [W + 0.01, 0.013, 0.006], 0.0015, CONCRETE);
    // The handle: two tubes, each in two lengths.
    s.bar([[side * 0.09, TOP - 0.16, -0.055], [side * 0.09, TOP + 0.16, -0.055]], 0.0092, TUBE, HANDLE, 14, 2);
    s.bar([[side * 0.09, TOP + 0.15, -0.055], [side * 0.09, TOP + 0.315, -0.055]], 0.0068, TUBE, HANDLE, 14, 2);
    s.box([side * 0.09, TOP + 0.158, -0.055], [0.0125, 0.008, 0.0125], 0.004, RUBBER, HANDLE);
    s.box([side * 0.09, TOP + 0.012, -0.055], [0.017, 0.01, 0.017], 0.004, RUBBER);
  }
  s.box([0, TOP + 0.325, -0.055], [0.108, 0.0165, 0.0165], 0.015, RUBBER, HANDLE);
  s.box([0, TOP + 0.342, -0.055], [0.017, 0.004, 0.008], 0.003, METAL, HANDLE);
  s.bar([[0.078, TOP + 0.312, -0.045], [0.074, TOP + 0.285, -0.032], [0.071, TOP + 0.262, -0.03]], 0.0016, RUBBER, HANDLE, 6, 6);
  s.box([0.069, TOP + 0.225, -0.029], [0.021, 0.036, 0.0014], 0.0012, TAG, HANDLE, 0.25);
  // The roof and what stands on it.
  s.box([0, TOP + 0.006, 0], [W, 0.004, D], 0.001, ROOF);
  s.box([-0.125, TOP + 0.038, -0.01], [0.042, 0.032, 0.04], 0.002, CONCRETE);
  s.box([-0.125, TOP + 0.073, -0.01], [0.047, 0.003, 0.045], 0.001, METAL);
  s.box([0.135, TOP + 0.03, 0.045], [0.036, 0.022, 0.026], 0.002, METAL);
  s.box([0.045, TOP + 0.028, 0.06], [0.026, 0.019, 0.022], 0.002, METAL);
  s.lathe([0.135, TOP + 0.052, 0.045], 1, [[0.019, 0], [0.019, 0.007], [0.019, 0.007], [0.004, 0.007]], METAL, 0, 20);
  s.lathe([0.045, TOP + 0.047, 0.06], 1, [[0.014, 0], [0.014, 0.006], [0.014, 0.006], [0.003, 0.006]], METAL, 0, 18);
  s.lathe([0.15, TOP + 0.03, -0.055], 1, [[0.03, 0], [0.03, 0.055], [0.03, 0.055], [0.002, 0.075]], METAL, 0, 22);
  for (const [x, z] of [[0.132, -0.073], [0.168, -0.073], [0.132, -0.037], [0.168, -0.037]]) s.bar([[x, TOP, z], [x, TOP + 0.034, z]], 0.002, METAL, 0, 6, 1);
  for (const [x, h] of [[-0.03, 0.05], [-0.012, 0.062], [0.006, 0.044]]) s.lathe([x, TOP, 0.075], 1, [[0.0055, 0], [0.0055, h], [0.0095, h], [0.0095, h + 0.006], [0.0095, h + 0.006], [0.001, h + 0.012]], METAL, 0, 12);
  s.bar([[-0.155, TOP + 0.07, 0.01], [-0.155, TOP + 0.2, 0.01]], 0.0016, METAL, 0, 6, 2);
  for (const y of [0.13, 0.155, 0.175]) s.bar([[-0.178, TOP + y, 0.01], [-0.132, TOP + y, 0.01]], 0.0011, METAL, 0, 5, 1);
  // The way in.
  s.box([0, LOW + 0.054, D + 0.024], [0.05, 0.0035, 0.022], 0.0012, METAL);
  s.box([0, LOW + 0.004, D + 0.02], [0.046, 0.005, 0.016], 0.0012, CONCRETE);
  // The case under it: tray, wheel boxes, forks, wheels, and the small handle on its side.
  s.box([0, 0.0965, 0], [W + 0.017, 0.0125, D + 0.017], 0.009, PLINTH);
  WHEELS.forEach(([x, y, z], i) => {
    s.box([x, 0.0835, z], [0.032, 0.009, 0.026], 0.006, RUBBER);
    for (const k of [-1, 1]) s.box([x, y + 0.017, z + k * 0.0165], [0.0095, 0.029, 0.0022], 0.0018, METAL);
    s.lathe([0, 0, 0], 2, [[0.029, -0.0125], [0.038, -0.0125], [WHEEL, -0.0085], [WHEEL, 0.0085], [0.038, 0.0125], [0.029, 0.0125]], RUBBER, i + 1, 40);
    for (const k of [-1, 1]) s.lathe([0, 0, 0], 2, [[0.0005, k * 0.0095], [0.0295, k * 0.0095]], HUB, i + 1, 40);
    for (const k of [-1, 1]) s.lathe([x, y, z + k * 0.0205], 2, [[0.0065, -k * 0.003], [0.0065, k * 0.0015], [0.0065, k * 0.0015], [0.0005, k * 0.002]], METAL, 0, 12);
  });
  const grip: Three[] = [[W + 0.012, 0.36, -0.05], [W + 0.036, 0.362, -0.045], [W + 0.04, 0.362, 0], [W + 0.036, 0.362, 0.045], [W + 0.012, 0.36, 0.05]];
  s.bar(grip, 0.0075, RUBBER, 0, 10, 20);
  for (const z of [-0.05, 0.05]) s.box([W + 0.012, 0.36, z], [0.004, 0.015, 0.011], 0.002, METAL);
  return s;
}

/** What darkens its corners. */
export const SHADES: readonly (readonly [Three, Three])[] = [
  [[0, (LOW + TOP) / 2, 0], [W, (TOP - LOW) / 2, D]],
  [[0, 0.096, 0], [W + 0.017, 0.012, D + 0.017]],
  ...WHEELS.map(([x, , z]): readonly [Three, Three] => [[x, 0.045, z], [0.03, 0.04, 0.014]]),
  [[-0.125, TOP + 0.038, -0.01], [0.042, 0.032, 0.04]],
  [[0.135, TOP + 0.03, 0.045], [0.036, 0.022, 0.026]],
  [[0.15, TOP + 0.05, -0.055], [0.028, 0.035, 0.028]],
  [[0, LOW + 0.054, D + 0.024], [0.05, 0.003, 0.022]],
  [[0, TOP + 0.017, D + 0.006], [W, 0.012, 0.004]],
  [[W + 0.006, TOP + 0.017, 0], [0.004, 0.012, D]],
];

/** Which window of its front a place belongs to, or -1. */
export function windowAt(x: number, y: number): number {
  const [i, j] = [Math.floor(((x + W) / (2 * W)) * BAYS), Math.floor((y - LOW) / FLOOR)];
  return i >= 0 && i < BAYS && j >= 0 && j < FLOORS ? i + j * BAYS : -1;
}

/** A case on four wheels: rolls along its own width, tips over the wheels of one side, falls back and knocks. */
export class Case {
  x = 0;
  tilt = 0;
  y = 0;
  vx = 0;
  vt = 0;
  vy = 0;
  /** Held by its handle: where the hand wants it. */
  hand: { x: number; tilt: number } | null = null;
  /** How hard it knocked on the ground in the last step. */
  knock = 0;
  constructor(private readonly least = -0.17, private readonly most = 0.1) {}

  step(dt: number): boolean {
    this.knock = 0;
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const t = Math.min(left, 1 / 240);
      if (this.hand) {
        this.vt += ((this.hand.tilt - this.tilt) * 170 - this.vt * 17) * t;
        this.vx += ((this.hand.x - this.x) * 120 - this.vx * 16) * t;
        this.tilt += this.vt * t;
      } else {
        this.vx += (-this.x * 7 - this.vx * 2.6) * t;
        if (this.tilt || this.vt) {
          const before = this.tilt;
          this.vt -= Math.sign(this.tilt || this.vt) * 15 * t;
          this.tilt += this.vt * t;
          if (before && before * this.tilt <= 0) {
            this.knock = Math.max(this.knock, Math.abs(this.vt));
            if (Math.abs(this.vt) < 0.45) this.tilt = this.vt = 0;
            else this.vt *= 0.5;
          }
        }
      }
      this.tilt = clamp(this.tilt, -0.5, 0.5);
      this.x = clamp(this.x + this.vx * t, this.least, this.most);
      if (this.y > 0 || this.vy > 0) {
        this.vy -= 7 * t;
        this.y += this.vy * t;
        if (this.y <= 0) {
          this.y = 0;
          this.knock = Math.max(this.knock, -this.vy * 1.6);
          this.vy = this.vy < -0.35 ? this.vy * -0.32 : 0;
        }
      }
    }
    if (!this.hand && Math.abs(this.x) < 0.0012 && Math.abs(this.vx) < 0.008) this.x = this.vx = 0;
    return this.hand !== null || this.tilt !== 0 || this.vt !== 0 || this.y > 0 || this.vx !== 0 || this.x !== 0;
  }

  /** Its bone: standing at `place`, `size` times as big. */
  bone(place: Three, size: number): number[] {
    const [c, n] = [Math.cos(this.tilt), Math.sin(this.tilt)];
    const px = this.tilt > 0 ? -0.165 : 0.165;
    const [ox, oy] = [this.x + px - (c * px - n * WHEEL), this.y + WHEEL - (n * px + c * WHEEL)];
    return bone([place[0] + Math.cos(TURN) * ox * size, place[1] + oy * size, place[2] - Math.sin(TURN) * ox * size], 0, TURN, this.tilt, size);
  }
}
