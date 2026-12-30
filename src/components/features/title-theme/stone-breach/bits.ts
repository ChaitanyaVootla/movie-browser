/** The small things: crumbs that jump, roll and lie, and dust. */
import type { Scene } from "./layout";
import { MOST_CRUMBS, MOST_DUST } from "./renderer";

interface Crumb {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  a: [number, number, number];
  w: [number, number, number];
  seed: number;
  life: number;
  lies: boolean;
  /** Lies on this piece of the wall, not on the ground. */
  under?: number;
}
interface Dust {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  age: number;
  lasts: number;
  seed: number;
  much: number;
  turn: number;
}

export class Bits {
  readonly crumbs: Crumb[] = [];
  readonly dust: Dust[] = [];
  readonly crumbData = new Float32Array(MOST_CRUMBS * 8);
  readonly dustData = new Float32Array(MOST_DUST * 8);

  constructor(private readonly s: Scene, private readonly rng: () => number) {}

  /** `n` crumbs from round here; `out` = how hard they fly. */
  chips(x: number, y: number, z: number, n: number, out: number, wide: number): void {
    const { rng, s } = this;
    for (let i = 0; i < n; i++) {
      if (this.crumbs.length >= MOST_CRUMBS) this.crumbs.shift();
      const turn = rng() * Math.PI * 2;
      const far = Math.sqrt(rng()) * wide;
      const fast = out * (0.25 + rng()) * s.s;
      const big = rng();
      this.crumbs.push({
        x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far * 0.7, z: z + rng() * 8,
        vx: Math.cos(turn) * fast, vy: Math.sin(turn) * fast * 0.8 - out * 0.35 * s.s, vz: (40 + rng() * 260) * s.s * Math.min(1, out / 180),
        r: (0.9 + 1.7 * big + 4.6 * big ** 7) * s.s,
        a: [rng() * 6, rng() * 6, rng() * 6], w: [(rng() - 0.5) * 26, (rng() - 0.5) * 26, (rng() - 0.5) * 26],
        seed: rng(), life: 5 + rng() * 4, lies: false,
      });
    }
  }

  /** One that stays where the stone broke. */
  crumbOn(x: number, y: number, z: number, life: number, under: number): void {
    const { rng, s } = this;
    if (this.crumbs.length >= MOST_CRUMBS) return;
    const r = (2 + 4.4 * rng() ** 2) * s.s;
    this.crumbs.push({ x, y: y - r * 0.5 - 3.4 * s.s, z, vx: 0, vy: 0, vz: 0, r, a: [rng() * 6, rng() * 6, rng() * 6], w: [2, 1, 3], seed: rng(), life, lies: true, under });
  }
  /** What lay on stone that is no longer there falls. */
  shake(stands: (piece: number) => boolean): void {
    for (const c of this.crumbs) if (c.under !== undefined && !stands(c.under)) Object.assign(c, { under: undefined, lies: false, vz: 60 * this.s.s, life: 6 });
  }

  puff(x: number, y: number, z: number, r: number, much: number, vx = 0, vy = 0): void {
    const { rng, s } = this;
    if (this.dust.length >= MOST_DUST) this.dust.shift();
    this.dust.push({ x, y, z, vx: vx + (rng() - 0.5) * 22 * s.s, vy: vy + (rng() - 0.6) * 14 * s.s, r: r * 0.55, grow: r * 1.1, age: 0, lasts: 0.9 + rng() * 0.8, seed: rng(), much, turn: rng() * 6 });
  }

  /** True while something moves. */
  step(dt: number, fall: number): boolean {
    const { s } = this;
    let moves = false;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i];
      if (!c.lies) {
        c.vy += fall * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        for (let k = 0; k < 3; k++) c.a[k] += c.w[k] * dt;
        const floor = s.floor + 4 * s.s;
        if (c.y > floor && c.z < 34) {
          c.y = floor;
          c.vy *= -0.3;
          c.vx *= 0.6;
          c.vz *= 0.5;
          for (let k = 0; k < 3; k++) c.w[k] *= 0.5;
          if (Math.abs(c.vy) < 24) c.lies = true;
        }
        moves = true;
      } else {
        c.life -= dt;
        // It goes into the dust, small first.
        if (c.life < 1) {
          c.r *= 1 - 2 * dt;
          moves = true;
        }
      }
      if (c.life < 0 || c.y > s.height + 60) this.crumbs.splice(i, 1);
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.age += dt / d.lasts;
      const slow = Math.exp(-dt * 2.6);
      d.vx *= slow;
      d.vy = d.vy * slow + 9 * s.s * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += d.grow * dt * Math.exp(-d.age * 2.4);
      if (d.age >= 1) this.dust.splice(i, 1);
      moves = true;
    }
    return moves;
  }

  /** Seconds until a lying crumb begins to go. */
  get quiet(): number {
    return Math.max(0, Math.min(60, ...this.crumbs.map((c) => c.life - 1)));
  }
  skip(seconds: number): void {
    for (const c of this.crumbs) if (c.lies) c.life = Math.max(0.99, c.life - seconds);
  }

  fill(): void {
    this.crumbs.forEach((c, i) => {
      const o = i * 8;
      this.crumbData.set([c.x, c.y, c.z, Math.max(0, c.r), c.a[0], c.a[1], c.a[2], c.seed], o);
    });
    this.dust.forEach((d, i) => this.dustData.set([d.x, d.y, d.z, d.r, d.age, d.seed, d.much, d.turn], i * 8));
  }
}
