/** What it does: by itself, under the hand that tears it off, and at a click. */
import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { StrokeStep, SurfaceScene } from "../kit/surface";
import type { Go, Timeline } from "../kit/surface/events";
import { grow, Living } from "./growth";
import type { Place, Shelf } from "./layout";
import { SPRITE } from "./renderer";
import { DUST, PIECES, SHELVES } from "./sprites";

const MOST = 1500;
const FALLS = 900;

/** What came off: a shelf, a piece of thread, a cloud of spores. */
interface Loose {
  x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; kind: number; seed: number;
  age: number; life: number; dry: number;
}

interface Stand {
  living: Living;
  shelves: readonly Shelf[];
  open: Float32Array;
}

const over = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

export class Play {
  readonly sprites = new Float32Array(MOST * SPRITE);
  count = 0;
  /** 0..1 light of the great bloom. */
  glow = 0;
  private readonly main: Stand;
  private readonly bloom: Stand;
  private readonly fans: Stand;
  /** What grows where somebody clicked; the oldest goes when a third comes. */
  private planted: Stand[] = [];
  private loose: Loose[] = [];

  constructor(private readonly scene: SurfaceScene, private readonly place: Place, private readonly time: Timeline, private readonly rng: Rng) {
    this.main = this.stand(new Living(place.web, place.step, place.k, 1), place.shelves, 1);
    this.fans = this.stand(new Living(place.fans, 2.6 * place.k, place.k, 1, 0.8), [], 1);
    this.fans.living.pace = 26 * place.k;
    this.bloom = this.stand(new Living(place.bloom, place.step, place.k, 0), place.blooms, 0);
    this.bloom.living.pace = 620 * place.k;
    this.bloom.living.fill = 3.2;
    this.write();
  }

  get threads(): Float32Array[] {
    return [this.fans, this.main, this.bloom, ...this.planted].map((s) => s.living.out);
  }
  private stand(living: Living, shelves: readonly Shelf[], open: number): Stand {
    return { living, shelves, open: new Float32Array(shelves.length).fill(open) };
  }
  private get all(): Stand[] {
    return [this.main, this.fans, this.bloom, ...this.planted];
  }

  /** The tips draw back a little, unseen, so that they can come while somebody looks. */
  open(): void {
    const { living, open, shelves } = this.main;
    const { web } = living;
    for (let i = 0; i < web.n; i++) if (web.way[i] > this.place.long * 0.8) living.tear(i, 0.2);
    const fans = this.fans.living;
    for (let i = 0; i < fans.web.n; i++) if (fans.web.way[i] > 9 * this.place.k) fans.tear(i, 0.5);
    shelves.forEach((s, i) => (open[i] = living.there[s.on] < 1 || i % 5 === 0 ? 0 : 1));
    living.pace = 150 * this.place.k;
    this.write();
  }

  private throwOff(x: number, y: number, kind: number, size: number, push: Point, dry = 0): void {
    if (this.loose.length > 620) return;
    const { rng, place: { k } } = this;
    this.loose.push({
      x, y, kind, size, dry, seed: rng(), turn: rng() * 6.28, spin: between(rng, -7, 7),
      vx: push.x * between(rng, 0.4, 1) + between(rng, -70, 70) * k, vy: push.y * between(rng, 0.4, 1) + between(rng, -150, 10) * k, age: 0, life: between(rng, 0.9, 1.6),
    });
  }

  /** A cloud of spores. */
  private puff(x: number, y: number, n: number, speed: number, size: number): void {
    const { rng, place: { k } } = this;
    for (let i = 0; i < n && this.loose.length < 1000; i++) {
      const [a, v] = [rng() * 6.28, speed * k * rng() ** 0.6];
      const large = rng() < 0.16;
      this.loose.push({
        x, y, kind: DUST, seed: rng(), size: (large ? between(rng, 14, 30) : between(rng, 0.9, 2.3)) * size * k, dry: large ? 0.2 : 1,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18 * k, turn: 0, spin: 0, age: 0, life: between(rng, 1.4, 3.1) * (large ? 0.7 : 1),
      });
    }
  }

  /** Tears off all that `hit` finds. Returns how much came off. */
  private tear(hit: (x: number, y: number) => boolean, push: Point, wait: number): number {
    const { rng, place: { k } } = this;
    let off = 0;
    for (const { living, shelves, open } of this.all) {
      const { web, there } = living;
      for (let i = 0; i < web.n; i++) {
        if (there[i] <= 0 || !hit(web.x[i], web.y[i])) continue;
        off++;
        if (web.r[i] > 0.5 * k && rng() < 0.1 + web.r[i] / (12 * k)) this.throwOff(web.x[i], web.y[i], SHELVES + Math.floor(rng() * PIECES), (3.2 + web.r[i] * 1.7) * between(rng, 0.7, 1.3), push, living.dry[i]);
        living.tear(i, wait * between(rng, 0.85, 1.3));
      }
      shelves.forEach((s, j) => {
        if (open[j] <= 0 || there[s.on] > 0) return;
        this.throwOff(web.x[s.on], web.y[s.on], s.kind, s.size * open[j], push);
        this.puff(web.x[s.on], web.y[s.on], 5, 60, 0.8);
        open[j] = 0;
      });
    }
    return off;
  }

  stroke({ from, to, speed, way }: StrokeStep): void {
    const { k } = this.place;
    const [ex, ey] = [to.x - from.x, to.y - from.y];
    const long = ex * ex + ey * ey || 1;
    const r = clamp(19 + speed / 60, 20, 40) * k;
    const v = clamp(speed, 120, 900) * 0.45;
    const l = Math.sqrt(long);
    this.main.living.pace = 60 * k;
    const off = this.tear((x, y) => {
      const t = clamp(((x - from.x) * ex + (y - from.y) * ey) / long, 0, 1);
      return Math.hypot(x - from.x - ex * t, y - from.y - ey * t) < r;
    }, { x: (ex / l) * v, y: (ey / l) * v }, 1.7);
    if (off || way % 40 < l) this.puff(to.x, to.y, off ? 6 : 2, 70, 0.8);
  }

  /** A new one, where somebody touched the wall. */
  private plant(at: Point, wide: number): void {
    const { place, scene, rng } = this;
    const { k, step } = place;
    const goals = Array.from({ length: 130 }, (): Point => {
      const [a, d] = [rng() * 6.28, wide * k * rng() ** 0.55];
      return { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
    });
    const web = grow({ goals, roots: [at], step: step * 0.8, near: 6 * k, far: 80 * k, most: 900, least: 3, tip: 0.6 * k, thickest: 4 * k, shut: (x, y) => x < 0 || y < 0 || x > scene.width || y > scene.height }, rng);
    const living = new Living(web, step * 0.8, k, 0);
    living.alive = true;
    living.pace = 210 * k;
    const shelves: Shelf[] = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * 6.28 + rng();
      return { on: Math.min(web.n - 1, Math.floor(rng() ** 1.5 * web.n * 0.4)), turn: a, size: between(rng, 8, 19) * k, kind: i % SHELVES, seed: rng() };
    });
    this.planted.push(this.stand(living, shelves, 0));
    if (this.planted.length > 2) this.wither(this.planted[0], 0.9, () => this.planted.shift());
  }

  /** It turns grey, then it falls. */
  private wither(s: Stand, seconds: number, then: () => void): void {
    const { living } = s;
    living.alive = false;
    this.time.over(seconds, (t) => living.dry.fill(t));
    this.time.after(seconds + 0.05, () => {
      this.shed(s);
      then();
    });
  }

  private shed({ living, shelves, open }: Stand): void {
    const { rng, place: { k } } = this;
    const { web } = living;
    for (let i = 0; i < web.n; i++) {
      if (living.there[i] > 0.3 && rng() < 0.13) this.throwOff(web.x[i], web.y[i], SHELVES + Math.floor(rng() * PIECES), (3 + web.r[i] * 1.5) * between(rng, 0.7, 1.3), { x: 0, y: 40 * k }, 1);
      living.tear(i, 0);
    }
    shelves.forEach((s, j) => {
      if (open[j] > 0.2) this.throwOff(web.x[s.on], web.y[s.on], s.kind, s.size, { x: 0, y: 30 * k }, 0.8);
      open[j] = 0;
    });
  }

  click(go: Go, x: number, y: number): void {
    const { place, time, scene } = this;
    const { k } = place;
    if (go === 1) {
      this.puff(x, y, 60, 190, 1);
      this.plant({ x, y }, 62);
      return;
    }
    if (go === 2) {
      // A whole piece comes off at once.
      const r = 128 * k;
      this.main.living.pace = 120 * k;
      const off = this.tear((px, py) => Math.hypot(px - x, py - y) < r * (0.82 + 0.18 * Math.sin(Math.atan2(py - y, px - x) * 5 + x)), { x: 0, y: -170 * k }, 1.1);
      this.puff(x, y, off > 40 ? 120 : 70, 330, 1.2);
      if (off < 40) this.plant({ x, y }, 95);
      return;
    }
    // Everywhere at once: then it has used itself up, turns grey and falls, and the title is free.
    const { ink } = scene;
    const { bloom, main } = this;
    bloom.living.alive = true;
    bloom.living.dry.fill(0);
    time.over(0.75, (t) => (this.glow = t * t));
    time.after(0.8, () => {
      for (let i = 0; i < 9; i++) this.puff(ink.left + ink.width * ((i + 0.5) / 9), ink.top + ink.height * this.rng(), 58, 280, 1.35);
      time.over(1.4, (t) => (this.glow = 1 - t));
    });
    time.after(0.95, () => {
      for (const s of this.planted) this.wither(s, 0.42, () => undefined);
      this.wither(bloom, 0.42, () => (this.planted = []));
      main.living.alive = this.fans.living.alive = false;
      time.over(0.42, (t) => main.living.dry.fill(t));
    });
    time.after(1.44, () => {
      const { living } = main;
      const edge = ink.left + ink.width + 40 * k;
      const { web } = living;
      // What stands on the still's own wall stays.
      const torn = (px: number) => scene.phone || px < edge;
      this.tear((px, py) => (torn(px) && py > ink.top - 130 * k), { x: 0, y: 30 * k }, 1.6);
      for (let i = 0; i < web.n; i++) living.dry[i] = living.there[i] > 0 ? living.dry[i] : 0;
      time.over(1.2, (t) => {
        for (let i = 0; i < web.n; i++) living.dry[i] = Math.min(living.dry[i], 1 - t);
      });
      living.pace = 170 * k;
      living.alive = this.fans.living.alive = true;
    });
  }

  /** By itself: a swelling walks through it, and where it arrives the shelves let their spores go. */
  alone(turn: number): void {
    const { place, time, main, rng } = this;
    if (turn === 1) return;
    const { swell } = main.living;
    time.over(2.8, (t) => {
      swell.at = place.long * (0.1 + 0.95 * t);
      swell.much = Math.sin(Math.PI * t) ** 0.6;
      if (t === 1) swell.much = 0;
    });
    const some = [...place.shelves.keys()].filter((j) => main.open[j] > 0.9).sort(() => rng() - 0.5).slice(0, 7);
    for (const j of some) {
      const s = place.shelves[j];
      time.after(2.8 * clamp(place.web.way[s.on] / place.long - 0.05, 0.05, 0.95), () => this.puff(place.web.x[s.on] + Math.cos(s.turn) * s.size, place.web.y[s.on] + Math.sin(s.turn) * s.size, 14, 46, 0.9));
    }
  }

  step(dt: number): boolean {
    let moving = false;
    for (const { living, shelves, open } of this.all) {
      if (living.step(dt)) moving = true;
      shelves.forEach((s, j) => {
        const ready = living.alive && living.there[s.on] >= 1 && living.thick[s.on] > 0.45;
        if (!ready || open[j] >= 1) return;
        open[j] = Math.min(1, open[j] + dt * (living.fill > 2 ? 3 : 0.9) * (0.6 + 0.8 * s.seed));
        moving = true;
      });
    }
    const { height } = this.scene;
    const { k } = this.place;
    this.loose = this.loose.filter((l) => (l.age += dt) < l.life && l.y < height + 30);
    for (const l of this.loose) {
      if (l.kind === DUST) {
        const drag = Math.exp(-dt * 2.6);
        l.vx = l.vx * drag + Math.sin(l.age * 2 + l.seed * 40) * 9 * k * dt * 6;
        l.vy = l.vy * drag - 7 * k * dt;
      } else l.vy += FALLS * k * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.turn += l.spin * dt;
    }
    return moving || this.loose.length > 0;
  }

  write(): void {
    const out = this.sprites;
    let n = 0;
    const put = (x: number, y: number, turn: number, size: number, kind: number, seed: number, strength: number, dry: number) => {
      if (n >= MOST) return;
      out.set([x, y, turn, size, kind, seed, strength, dry], n++ * SPRITE);
    };
    for (const { living, shelves, open } of this.all) {
      living.write();
      shelves.forEach((s, j) => {
        const o = open[j];
        if (o <= 0.02) return;
        const swell = living.swell;
        const d = (living.web.way[s.on] - swell.at) / (46 * this.place.k);
        const size = s.size * over(o) * (1 + 0.16 * swell.much * Math.exp(-d * d));
        put(living.web.x[s.on] + Math.cos(s.turn) * size * 0.45, living.web.y[s.on] + Math.sin(s.turn) * size * 0.45, s.turn, size, s.kind, s.seed, Math.min(1, o * 4), living.dry[s.on]);
      });
    }
    for (const l of this.loose) {
      const left = 1 - l.age / l.life;
      if (l.kind === DUST) put(l.x, l.y, 0, l.size * (1 + 0.6 * l.age), DUST, l.seed, l.dry * Math.min(1, l.age * 9) * left, 0);
      else put(l.x, l.y, l.turn, l.size, l.kind, l.seed, Math.min(1, left * 4), l.dry);
    }
    this.count = n;
  }
}
