/** The record as a plain under a low camera (pure): where a point of the hero lies on it, and how it turns. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export interface View {
  /** Middle of the picture, the height where the plain would vanish, focal length: css px. The camera is 1 above the record. */
  mid: number;
  sky: number;
  focal: number;
  /** The record's middle on the plain (to the right, away from us), its radius and that of its paper label. */
  x: number;
  z: number;
  rim: number;
  label: number;
  /** Here the record has sunk into the dark, css px: at the top of the hero, and how much further left at its foot. */
  end: number;
  back: number;
  /** How far the still goes to the right, css px. */
  shift: number;
}

/** The still is this wide on a desktop, at the right end of the hero; his face begins at FACE of it. */
const STILL = 960;
const FACE = 0.575;

export function viewFor(width: number, ink: Rect, phone: boolean): View {
  const k = ink.width / 500;
  if (phone) {
    const sky = ink.top - 176 * k;
    const focal = 590 * k;
    const w = 830 * k;
    return { mid: width / 2, sky, focal, x: 0, z: focal / w, rim: 3.55, label: 0.42, end: width * 3, back: 0, shift: 0 };
  }
  const shift = clamp((1024 - width) * 0.5, 0, 110);
  const face = width - STILL * (1 - FACE) + shift;
  const mid = ink.left + 1.34 * ink.width;
  const sky = ink.top - 375 * k;
  const [focal, w] = [800 * k, 820 * k];
  const roomy = face > ink.left + 1.7 * ink.width;
  return { mid, sky, focal, x: roomy ? 0.1 : -0.1, z: focal / w, rim: 3, label: roomy ? 0.6 : 0.4, end: Math.min(face - 16, ink.left + 2.3 * ink.width), back: 125, shift };
}

/** From the record's middle: to the right, away from us. */
export function onRecord(v: View, x: number, y: number): Point {
  const w = Math.max(1, y - v.sky);
  return { x: (x - v.mid) / w - v.x, y: v.focal / w - v.z };
}
export function onHero(v: View, q: Point): Point {
  const z = Math.max(0.05, q.y + v.z);
  return { x: v.mid + (v.focal * (q.x + v.x)) / z, y: v.sky + v.focal / z };
}
/** Clockwise from straight away from us, as a record turns. */
export const angleOf = (q: Point): number => Math.atan2(q.x, q.y);

const STEP = 1 / 240;
/** The turntable: in its place it stands still; pulled it comes back with a small swing, and it can drive whole rounds. */
export class Deck {
  /** How far it is turned out of its place, and how fast that changes. */
  turn = 0;
  speed = 0;
  /** How far the lights have run in their grooves, and how fast. */
  run = 0;
  pace = 0;
  private aim: number | null = null;
  private left = 0;
  private owed = 0;

  /** `reach`: so far the hand can pull it out of its place, radians. */
  constructor(private readonly reach: number) {}

  /** The hand pulls the record along by this angle. */
  pull(by: number): void {
    const from = this.aim ?? this.turn;
    // The further it is out of its place, the heavier it goes.
    this.aim = clamp(from + by * (1 - Math.min(0.95, Math.abs(from) / this.reach) * (Math.sign(by) === Math.sign(from) ? 1 : 0)), -this.reach, this.reach);
    this.left = 0.16;
    this.pace = clamp(this.pace + by * 2.2, -2.2, 2.2);
  }
  kick(by: number): void {
    this.speed += by;
  }
  rush(pace: number): void {
    this.pace = Math.max(this.pace, pace);
  }
  /** True while anything moves. `led`: something else sets the turn. */
  step(dt: number, led = false): boolean {
    this.owed = Math.min(this.owed + dt, 0.1);
    for (; this.owed >= STEP; this.owed -= STEP) {
      if ((this.left -= STEP) <= 0) this.aim = null;
      if (!led) {
        const [to, k, slow] = this.aim === null ? [0, 95, 9] : [this.aim, 700, 48];
        this.speed += (-k * (this.turn - to) - slow * this.speed) * STEP;
        this.turn += this.speed * STEP;
      }
      this.pace *= Math.exp(-STEP * 1.15);
      this.run += this.pace * STEP;
    }
    if (Math.abs(this.pace) < 0.012) this.pace = 0;
    const rests = !led && this.aim === null && Math.abs(this.turn) < 0.0004 && Math.abs(this.speed) < 0.004;
    if (rests) this.turn = this.speed = 0;
    return !rests || this.pace !== 0;
  }
}
