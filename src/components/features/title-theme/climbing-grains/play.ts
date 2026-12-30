/** What they do: by themselves, under the hand, and at a click. */
import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { StrokeStep, SurfaceScene } from "../kit/surface";
import type { Go, Timeline } from "../kit/surface/events";
import type { Place } from "./layout";
import { BEFORE, Swarm, type Tower } from "./swarm";

/** Seconds they go on climbing after the last thing that stirred them. */
const CALM_AFTER = 2.6;

export class Play {
  readonly swarm: Swarm;
  private awake = 0;
  private want = 1;
  private readonly rest: Tower[];
  private readonly hand: Tower;
  private readonly called: Tower;
  private handUntil = 0;
  private now = 0;

  constructor(private readonly scene: SurfaceScene, private readonly place: Place, private readonly time: Timeline, private readonly rng: Rng) {
    this.rest = place.towers.map((t) => ({ ...t }));
    const k = place.k;
    this.hand = { x: 0, top: 0, half: 96 * k, much: 0 };
    this.called = { x: 0, top: 0, half: 96 * k, much: 0 };
    this.swarm = new Swarm(place.ground, place.heap, place.far, [...this.rest, this.hand, this.called], rng);
  }

  get behind(): number {
    return Math.round(this.place.heap * (1 - BEFORE));
  }

  /** They are stirred for so many seconds, this fast. */
  private stir(seconds: number, haste = 1): void {
    this.awake = Math.max(this.awake, seconds);
    this.want = Math.max(this.want, haste);
  }

  /** The hand is near, not pressed: they pile up towards it. */
  lure(p: Point): boolean {
    const { ink } = this.scene;
    const k = this.place.k;
    if (p.x > this.place.ground.width - 90 * k || p.y < ink.top - 90 * k || p.y > this.place.ground.base(p.x) + 60 * k) return this.hand.much > 0.02;
    this.hand.x += (p.x - this.hand.x) * (this.hand.much > 0.1 ? 0.25 : 1);
    this.hand.top = p.y + 34 * k;
    this.handUntil = this.now + 1.4;
    this.stir(1.6, 1.7);
    return true;
  }

  stroke({ from, to, speed }: StrokeStep): void {
    const hit = this.swarm.plough(from, to, clamp(34 + speed / 34, 36, 62) * this.place.k, speed);
    const jumped = this.swarm.leap(from, to, clamp(speed / 1800, 0.12, 0.75));
    this.handUntil = 0;
    this.stir(hit + jumped ? CALM_AFTER : 1.2, 1.5);
  }

  /** From here on they want to be up at p. */
  private call(p: Point, seconds: number, haste: number): void {
    const { called, place, time } = this;
    called.x = p.x;
    called.top = Math.min(p.y, place.ground.base(p.x) - 60 * place.k);
    called.half = clamp((place.ground.base(p.x) - called.top) * 0.62, 70 * place.k, 150 * place.k);
    this.stir(seconds + CALM_AFTER, haste);
    time.over(0.25, (t) => (called.much = Math.max(called.much, t)));
    time.after(seconds, () => {
      called.much = 0;
      this.swarm.drop(p.x - called.half, p.x + called.half);
    });
  }

  click(go: Go, x: number, y: number): void {
    const { scene, place, swarm, time, rest } = this;
    const { k, ground } = place;
    const at = { x: Math.min(x, place.ground.width - 60 * k), y };
    this.handUntil = 0;
    this.hand.much = 0;
    if (go === 1) {
      // Blown apart; where nobody is they come running.
      const low = { x: at.x, y: Math.max(at.y, ground.base(at.x) - 6 * k) };
      swarm.burst(low, 120 * k, 430 * k);
      if (at.y < low.y - 40 * k) this.call(at, 1.7, 3);
      this.stir(CALM_AFTER + 0.6, 1.6);
      return;
    }
    if (go === 2) {
      this.call(at, 1.9, 4.2);
      return;
    }
    // Over everything: for a moment there is no title any more, then the heap comes down.
    this.called.much = 0;
    const before = place.towers;
    swarm.bold = true;
    this.stir(7, 7);
    const { ink } = scene;
    rest.forEach((t, i) => {
      t.x = ink.left + ink.width * [0.5, 0.12, 0.88][i];
      t.half = ink.width * [0.62, 0.42, 0.42][i];
      t.much = 1;
    });
    time.over(0.55, (t) => rest.forEach((r, i) => (r.top = before[i].top + (ink.top - (i ? 4 : 26) * k - before[i].top) * t)));
    time.after(1.5, () => {
      rest.forEach((r, i) => Object.assign(r, before[i], { much: 0 }));
      swarm.drop();
      swarm.bold = false;
      this.want = 1.5;
    });
    time.over(3.2, (t) => rest.forEach((r, i) => (r.much = before[i].much * t * t * (3 - 2 * t))), 2.3);
  }

  /** By themselves: a tower grows, the first time the one under the helicopter; they jump for it, then it comes down. */
  alone(turn: number): void {
    const { rest, time, rng, place } = this;
    const some = rest.filter((r) => r.much > 0.5);
    if (!some.length) return;
    const t = some[turn % 2 ? some.length - 1 : Math.floor(rng() * some.length)];
    const last = t === rest[2];
    const [top, more] = [place.towers[rest.indexOf(t)].top, (last ? between(rng, 48, 58) : between(rng, 24, 38)) * place.k];
    this.stir(4.4, 1.7);
    time.over(1.7, (u) => (t.top = top - more * u));
    if (last) for (const at of [1, 1.5, 1.8, 2.3]) time.after(at, () => this.swarm.jump(t.x, 50 * place.k, 2, 44 * place.k));
    time.after(2.7, () => {
      this.swarm.drop(t.x - t.half * 0.55, t.x + t.half * 0.55);
      t.top = top;
    });
  }

  step(now: number, dt: number): boolean {
    this.now = now;
    const { swarm, hand } = this;
    this.awake = Math.max(0, this.awake - dt);
    const go = this.awake > 0 ? 1 : 0;
    swarm.drive += (go - swarm.drive) * (1 - Math.exp(-dt * (go ? 9 : 2.6)));
    if (!go && swarm.drive < 0.02) swarm.drive = 0;
    swarm.haste += (this.want - swarm.haste) * (1 - Math.exp(-dt * 6));
    if (this.awake < 1.2) this.want = 1;
    const up = now < this.handUntil ? 1 : 0;
    hand.much += (up - hand.much) * (1 - Math.exp(-dt * (up ? 5 : 2)));
    // Two short steps are steadier than a long one.
    const parts = Math.max(1, Math.ceil(dt * 45));
    let moving = false;
    for (let i = 0; i < parts; i++) moving = swarm.step(dt / parts);
    return moving;
  }
}
