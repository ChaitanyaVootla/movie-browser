/** Pure: the needle. It rests in the cloth, flies to where a line begins, sews along it and flies back. */
import type { Point } from "../kit";
import type { Rod } from "./scene";
import { holeOf, lastHole, type Measure, type Seam } from "./seam";
import type { Stage } from "./stage";

export interface Pose extends Point {
  /** Where its middle is, and which way the point looks. */
  angle: number;
}
export const lengthOf = (u: number): number => 166 * u;
const RADIUS = 2.85;

/** Where it is kept: stuck in the lapel as tailors do, else beside the title, hanging from its thread. */
export function homeOf(s: Stage): Pose {
  const l = lengthOf(s.u);
  if (s.side) {
    const y = s.height * 0.53;
    const x = s.end[0] + s.end[1] * y;
    return { x: x - 51 * s.u, y, angle: -Math.PI / 2 - 0.12 };
  }
  const right = Math.max(s.logo.left + s.logo.width, ...s.rows.filter((r) => r.top < s.logo.top + s.logo.height + l * 0.5).map((r) => r.left + r.width));
  const room = s.width - right;
  if (room > 34) return { x: right + room * 0.52, y: s.logo.top + s.logo.height * 0.5 + 16, angle: Math.PI / 2 + Math.min(0.24, (room - 30) / l) };
  return { x: s.width - l * 0.62, y: s.free.top + 6, angle: Math.atan(s.end[1]) };
}
const poseOf = (a: Point, b: Point): Pose => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: Math.atan2(b.y - a.y, b.x - a.x) });
const near = (a: number, to: number) => to + ((((a - to + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
const smooth = (k: number) => k * k * k * (k * (6 * k - 15) + 10);

export class Needle {
  mode: "rest" | "fly" | "sew" = "rest";
  pose: Pose;
  lift = 0;
  /** How far its point has come along the line. */
  s = 0;
  seam: Seam | null = null;
  /** Seconds that a flight takes and that it has taken. */
  private span = 0.3;
  private t = 0;
  private from: Pose;
  private home: Pose;
  readonly length: number;

  constructor(readonly stage: Stage, readonly measure: Measure) {
    this.home = homeOf(stage);
    this.pose = { ...this.home };
    this.from = { ...this.home };
    this.length = lengthOf(stage.u);
  }
  get eye(): Point {
    return this.along(-0.5 * this.length + 12 * this.stage.u);
  }
  private along(d: number): Point {
    return { x: this.pose.x + Math.cos(this.pose.angle) * d, y: this.pose.y + Math.sin(this.pose.angle) * d };
  }
  private fly(span: number): void {
    this.from = { ...this.pose };
    [this.mode, this.t, this.span] = ["fly", 0, span];
  }
  sew(seam: Seam): void {
    this.seam = seam;
    this.s = 2;
    const to = seam.path.at(0);
    this.fly(Math.min(0.34, 0.12 + Math.hypot(to.x - this.pose.x, to.y - this.pose.y) / 2600));
  }
  goHome(): void {
    this.seam = null;
    this.fly(0.5);
  }
  private onLine(seam: Seam): Pose {
    return poseOf(seam.path.at(this.s - this.length), seam.path.at(this.s));
  }
  /** Returns "done" when a line is sewn, "home" when it is stuck in its place. */
  step(dt: number): "done" | "home" | null {
    if (this.mode === "rest") return null;
    if (this.mode === "fly") {
      this.t += dt;
      const k = Math.min(1, this.t / this.span);
      const e = smooth(k);
      const to = this.seam ? this.onLine(this.seam) : this.home;
      const a = near(this.from.angle, to.angle);
      const up = Math.sin(Math.PI * k);
      this.pose = { x: this.from.x + (to.x - this.from.x) * e, y: this.from.y + (to.y - this.from.y) * e - up * 26 * this.stage.u, angle: a + (to.angle - a) * e };
      this.lift = up * 34 * this.stage.u;
      if (k < 1) return null;
      this.lift = 0;
      this.mode = this.seam ? "sew" : "rest";
      return this.seam ? null : "home";
    }
    const seam = this.seam;
    if (!seam) return null;
    const length = seam.path.length;
    const end = lastHole(this.measure, length) + this.length + 10;
    // While the hand still draws it stays a little behind it.
    const goal = seam.whole ? end : Math.max(this.s, length - 46 * this.stage.u);
    const left = goal - this.s;
    const speed = seam.whole ? Math.max(640 * this.stage.u, left * 3.4) : left * 7;
    this.s = Math.min(goal, this.s + Math.min(speed, 2600) * dt);
    this.pose = this.onLine(seam);
    seam.sewn = this.s - this.length + 12 * this.stage.u;
    if (!seam.whole || this.s < end - 0.5) return null;
    seam.sewn = 1e6;
    return "done";
  }
  rod(): Rod {
    const l = this.length;
    const [a, b] = [this.along(-l / 2), this.along(l / 2)];
    const rod: Rod = { ax: a.x, ay: a.y, bx: b.x, by: b.y, radius: RADIUS * this.stage.u, pin: false, there: 1, over: l * 0.56, step: l * 4, from: 0, through: this.mode === "rest", inFrom: l * 0.56, inTo: l * 0.72, lift: this.lift };
    if (this.mode === "sew" && this.seam) {
      const { step, stitch } = this.measure;
      const back = this.s - l;
      const first = holeOf(this.measure, 0);
      const last = this.seam.whole ? lastHole(this.measure, this.seam.path.length) : Infinity;
      Object.assign(rod, { through: true, over: stitch, step, from: (((back - first) % step) + step) % step, inFrom: first + stitch - back, inTo: last - back });
    }
    return rod;
  }
}
