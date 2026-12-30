/** The upper half of a press (pure): it goes where it is sent at a pace, meets something hard on its way, and shuts only when told to. */
import { clamp } from "../kit/geometry";

export interface Leg {
  /** Css px down from where it stands open. */
  to: number;
  /** Css px/s. */
  pace: number;
  /** Seconds it stays there. */
  stay?: number;
  /** Goes on in this many jerks a second. */
  jerks?: number;
  /** Runs when it has arrived. */
  then?: () => void;
}

/** How fast it goes back up when nobody holds it. */
const UP: Leg = { to: 0, pace: 74 };
/** After the hand's last movement it is held this long, s. */
const HELD_S = 0.18;
/** In hard steel it gets this share of its pace. */
const HARD = 0.14;

export class Ram {
  /** How far down it is, css px. */
  at = 0;
  private legs: Leg[] = [];
  private stays = 0;
  private held = 0;
  private want = 0;
  private t = 0;

  /** `meet`: there it touches the title; `give`: so much further it can be forced by hand; `hit`: it met it, at this many css px/s. */
  constructor(private readonly meet: number, private readonly give: number, private readonly hit: (speed: number) => void) {}

  /** How far it has been driven into the title, css px. */
  get load(): number {
    return Math.max(0, this.at - this.meet);
  }

  run(...legs: Leg[]): void {
    this.legs = [...legs];
    this.stays = 0;
    this.held = 0;
  }

  /** The hand moves it by `dy`. Whatever it was doing, it lets go. */
  drag(dy: number): void {
    if (this.held <= 0) this.want = this.at;
    this.want = clamp(this.want + dy, 0, this.meet + this.give);
    this.held = HELD_S;
    this.legs = [];
  }

  /** True while it moves or has still to go somewhere. */
  step(dt: number): boolean {
    this.t += dt;
    const leg = this.held > 0 ? { to: this.want, pace: 1500 } : (this.legs[0] ?? UP);
    const deep = this.load > 0 && leg.to > this.at && leg.to <= this.meet + this.give;
    const jerk = leg.jerks ? Math.max(0, Math.sin(this.t * leg.jerks * Math.PI * 2)) * 2 : 1;
    const most = leg.pace * (deep ? HARD : 1) * jerk * dt;
    const before = this.at;
    // Slow movements end softly; a blow arrives with all its speed.
    this.at += clamp((leg.to - this.at) * Math.min(1, dt * Math.max(16, leg.pace / 16)), -most, most);
    if (Math.abs(leg.to - this.at) < 0.25) this.at = leg.to;
    if (before < this.meet && this.at >= this.meet) this.hit((this.at - before) / dt);
    if (this.held > 0) this.held -= dt;
    else if (this.legs.length && this.at === leg.to) {
      if (this.stays === 0) this.legs[0].then?.();
      this.stays += dt;
      if (this.stays >= (leg.stay ?? 0)) {
        this.legs.shift();
        this.stays = 0;
      }
    }
    return this.held > 0 || this.legs.length > 0 || this.at > 0;
  }
}
