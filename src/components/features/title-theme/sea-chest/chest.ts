/** Where the chest stands, how heavy its lid is, and when it beats (pure). */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface/measure";

export interface Place {
  /** The middle of its foot, css px. */
  x: number;
  y: number;
  /** Css px of half its length. */
  unit: number;
}

/** On the still's free ground, left of the people; where the still fills the hero, in the corner beside the texts. */
export function placeChest(s: Pick<SurfaceScene, "still" | "width" | "height">): Place {
  const { still } = s;
  if (still.left >= 1 || s.width < 600) return { x: still.left + 0.27 * still.width, y: still.top + 0.862 * still.height, unit: 0.216 * still.height };
  const unit = Math.min(0.155 * s.height, 0.125 * s.width);
  return { x: s.width - unit * 1.3, y: s.height - unit * 0.66, unit };
}

/** The lid never quite shuts: sand and shells lie on its rim. */
export const AJAR = 0.026;
export const WIDEST = 1.12;
const WEIGHT = 15;

/** The lid on its hinge: `angle` in radians. It is heavy; a hand lifts it, a blow from inside throws it up. */
export class Lid {
  angle = AJAR;
  private speed = 0;
  /** Where somebody holds it; null = nobody does. */
  held: number | null = null;

  blow(speed: number): void {
    this.speed = Math.max(this.speed, 0) + speed;
  }
  /** How hard it came down in this step (rad/s), 0 = it did not. */
  step(dt: number): number {
    let hit = 0;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) {
      const t = Math.min(left, 1 / 240);
      const pull = this.held === null ? 0 : (clamp(this.held, AJAR, WIDEST) - this.angle) * 130 - this.speed * 19 + WEIGHT * 0.8;
      this.speed += (pull - WEIGHT * Math.cos(this.angle * 0.8)) * t;
      this.angle += this.speed * t;
      if (this.angle > WIDEST) [this.angle, this.speed] = [WIDEST, Math.min(0, this.speed)];
      if (this.angle > AJAR || this.speed > 0) continue;
      this.angle = AJAR;
      const down = -this.speed;
      if (down > 0.35) hit = Math.max(hit, down);
      this.speed = down > 0.9 ? down * 0.24 : 0;
    }
    return hit;
  }
  resting(): boolean {
    return this.held === null && this.angle === AJAR && this.speed === 0;
  }
}

/** One beat = two blows: [seconds after its start, how strong]. */
export const BEAT = [[0, 1], [0.24, 0.62]] as const;
