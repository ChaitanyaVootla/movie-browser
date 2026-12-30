/** What the wall does by itself and with a hand. Places in css px of the layer, times in seconds. Pure. */
import { clamp, type Rng } from "../kit";
import { CIPHER, ringOf, RING } from "./alphabet";
import { launch, mod, newDrum, stepDrum, type Drum } from "./drums";
import { cellAt, COLUMNS, QUESTION, titleAt, type Stage } from "./layout";
import { RADIUS, STEP } from "./wall.glsl";

/** How bright a drum beside the title glows when it has found its place. */
const EMBER = 0.34;

export class Play {
  drums: Drum[] = [];
  stage: Stage;
  time = 0;
  goes = 0;
  /** Until then a click only nudges: the wall is busy. */
  private busyUntil = 0;
  private hand: { x: number; y: number; vx: number; vy: number; c: number; r: number } | null = null;
  private over: Drum | null = null;
  private slips = 0;

  constructor(stage: Stage, private readonly rng: Rng) {
    this.stage = stage;
    this.build();
  }

  private build(): void {
    const { c, r, cols, rows } = this.stage.grid;
    const old = new Map(this.drums.map((d) => [`${d.c},${d.r}`, d]));
    this.drums = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const home = titleAt(c + i, r + j);
        const base = ringOf(home || CIPHER.charAt(Math.floor(this.rng() * CIPHER.length)));
        this.drums.push(old.get(`${c + i},${r + j}`) ?? newDrum(c + i, r + j, home, base, this.rng()));
      }
    }
  }
  setStage(stage: Stage): void {
    this.stage = stage;
    this.hand = this.over = null;
    this.build();
    for (const d of this.drums) if (d.held) launch(d, 0);
  }

  drumAt(c: number, r: number): Drum | null {
    const g = this.stage.grid;
    const [i, j] = [c - g.c, r - g.r];
    return i < 0 || j < 0 || i >= g.cols || j >= g.rows ? null : this.drums[j * g.cols + i];
  }
  /** Letters per css px at the front of a drum. */
  private get grain(): number {
    return 1 / (0.5 * this.stage.rh * RADIUS * STEP);
  }
  private title(run: (d: Drum) => void): void {
    this.drums.forEach((d) => d.home && !d.held && run(d));
  }

  /** The first thing it does: everything runs, and the title comes out of it. */
  open(): void {
    for (const d of this.drums) {
      if (d.held) continue;
      const inTitle = Boolean(d.home);
      const wait = 0.05 * this.rng();
      if (inTitle) d.plan = [{ wait, time: 1.02 + 0.055 * d.c + 0.1 * d.r, to: 0, least: 30, gain: 0.12, hold: 0.45 }];
      else if (this.rng() < 0.75) d.plan = [{ wait, time: 0.8 + 1.3 * this.rng(), by: 8 + Math.floor(this.rng() * 26), gain: 0.15, hold: 0.4 }];
    }
    this.busyUntil = this.time + 0.9;
  }

  /** A small thing now and then: a letter of the title slips and is pulled back, or the cipher beside it moves on. */
  stir(): void {
    const free = this.drums.filter((d) => !d.held && !d.run && !d.plan.length);
    const letters = free.filter((d) => d.home);
    if (this.slips++ % 2 === 0 && letters.length) {
      const d = letters[Math.floor(this.rng() * letters.length)];
      const by = this.rng() < 0.5 ? 1 : -1;
      d.plan = [{ wait: 0, time: 0.34, by, gain: 0.3, hold: 0.3 }, { wait: 0.5, time: 0.24, by: -by, gain: 0.3, hold: 0.3 }];
      return;
    }
    const row = Math.floor(this.rng() * 3);
    for (const d of free) if (!d.home && d.r === row) d.plan = [{ wait: 0.07 * (d.c - this.stage.grid.c), time: 0.5 + 0.5 * this.rng(), by: 4 + Math.floor(this.rng() * 7), gain: 0.2, hold: 0.3 }];
  }

  /** A click. Returns whether there is a drum. */
  click(x: number, y: number): boolean {
    const { c, r } = cellAt(this.stage, x, y);
    if (!this.drumAt(c, r)) return false;
    if (this.time < this.busyUntil) return true;
    const go = this.goes++ % 3;
    if (go === 0) this.carry(c, r);
    else if (go === 1) this.lockstep(c, r);
    else this.question(c, r);
    return true;
  }
  /** One drum goes once round and takes the next ones along, to both sides, like a counter that carries over. */
  private carry(c: number, r: number): void {
    const line = clamp(r, 0, 2);
    for (const d of this.drums) {
      if (d.held || (d.r !== r && d.r !== line)) continue;
      const wait = 0.06 * Math.abs(d.c - c) + (d.r === r ? 0 : 0.12);
      if (d.home) d.plan = [{ wait, time: Math.min(1.1, 1.75 - wait), to: 0, least: 20, gain: 0.1, hold: 0.25 }];
      else if (d.c >= 0) d.plan = [{ wait, time: 1.1, by: 12 + Math.floor(this.rng() * 14), gain: 0.1, hold: 0.25 }];
      d.run = null;
    }
    this.busyUntil = this.time + 1.1;
  }
  /** The whole wall in one beat: three letters on, clack by clack, and home. */
  private lockstep(c: number, r: number): void {
    for (const d of this.drums) {
      if (d.held) continue;
      const lag = 0.014 * Math.hypot(d.c - c, (d.r - r) * 1.3);
      d.run = null;
      d.plan = [0, 1, 2].map((k) => ({ wait: k ? 0.1 : lag, time: 0.115, by: k ? 1 : Math.round(d.at) + 1 - d.at, gain: 0.35, hold: 0.45 }));
      d.plan.push(d.home ? { wait: 0.16, time: 0.42, to: 0, least: -1, gain: 0.15, hold: 0.3 } : { wait: 0.16, time: 0.42, by: -3, gain: 0.15, hold: 0.3 });
    }
    this.busyUntil = this.time + 1.35;
  }
  /** The whole wall runs until it has read everything; for a moment the title's own drums put the question. */
  private question(c: number, r: number): void {
    for (const d of this.drums) {
      if (d.held) continue;
      const asks = d.r >= 0 && d.r < 3 && d.c >= 0 ? QUESTION[d.r].charAt(d.c) : "";
      const word = asks && mod(ringOf(asks) - d.base, RING);
      const lag = Math.min(0.55, 0.045 * Math.hypot(d.c - c, d.r - r));
      const end = 3.0 + 0.075 * Math.abs(d.c - COLUMNS / 2 + 0.5) + 0.12 * Math.abs(d.r - 1) + 0.25 * this.rng();
      d.run = null;
      if (asks && d.home) {
        d.plan = [
          { wait: 0.72 + 0.018 * d.c, time: 0.36, to: word || 0, least: 8, gain: 0.15, hold: 0.45, shine: -1.05 },
          { wait: 0.98, time: 0.42, to: 0, least: 8, gain: 0.15, hold: 0.45 },
        ];
      } else if (asks) {
        d.plan = [
          { wait: 0.72 + 0.018 * d.c, time: 0.36, to: word || 0, least: 8, gain: 0.15, hold: 0.45, shine: 0.98 },
          { wait: 0.98, time: end - 2.2, by: 18 + Math.floor(this.rng() * 9), gain: 0.1, hold: 0.6, shine: 0.7, glow: EMBER },
        ];
      } else if (d.home) {
        // One letter more than the question has: it runs on until the title is back.
        d.plan = [{ wait: 0.72 + 0.018 * d.c, time: 1.7, to: 0, least: 40, gain: 0.1, hold: 0.75 }];
      } else {
        const time = end - lag;
        d.plan = [{ wait: lag, time, by: Math.round(time * (17 + 5 * this.rng())), gain: 0.12, hold: 0.86, shine: 0.55 + 0.3 * this.rng(), glow: EMBER }];
      }
    }
    this.busyUntil = this.time + 3.3;
  }

  /** The hand passes without pressing: the drum under it comes a little out of its notch and falls back. */
  hover(x: number, y: number, vx: number, vy: number): boolean {
    const { c, r } = cellAt(this.stage, x, y);
    const d = this.drumAt(c, r);
    if (d === this.over) return d !== null && Math.abs(vy) > 40 && this.nudge(d, vy * 0.0006);
    this.over = d;
    if (d) this.nudge(d, clamp((Math.abs(vy) > Math.abs(vx) ? vy : vx) / 700, -1, 1) * 2.4);
    return true;
  }
  private nudge(d: Drum, v: number): boolean {
    if (!d.held) d.leanV = clamp(d.leanV + v, -3.2, 3.2);
    return true;
  }
  leave(): void {
    this.over = null;
  }

  press(x: number, y: number): void {
    const { c, r } = cellAt(this.stage, x, y);
    this.hand = { x, y, vx: 0, vy: 0, c, r };
    this.take(c, r);
  }
  private take(c: number, r: number): void {
    const d = this.drumAt(c, r);
    if (!d) return;
    d.held = true;
    d.run = null;
    d.plan = [];
    d.v = 0;
  }
  /** The hand moves on: the drum it holds goes with it, those it leaves run on, those it sweeps over are struck. */
  drag(x: number, y: number, vx: number, vy: number): void {
    const h = this.hand;
    if (!h) return;
    const { x: x0, y: y0 } = h;
    const aim = cellAt(this.stage, x, y);
    const held = this.drumAt(h.c, h.r);
    const speed = Math.abs(vx) > 1.2 * Math.abs(vy) ? vx * 0.62 : vy;
    if (held?.held) {
      held.at += (y - y0) * this.grain;
      held.v = vy * this.grain;
    }
    const way = Math.sign(aim.c - h.c);
    while (way && h.c !== aim.c) {
      const left = this.drumAt(h.c, h.r);
      if (left?.held) launch(left, speed * this.grain);
      h.c += way;
      const edge = this.stage.x + (h.c + (way > 0 ? 0 : 1)) * this.stage.cw;
      h.r = cellAt(this.stage, x, y0 + (y - y0) * clamp((edge - x0) / (x - x0 || 1), 0, 1)).r;
      this.take(h.c, h.r);
    }
    Object.assign(h, { x, y, vx, vy });
  }
  /** `idle` = seconds since the hand last moved: held still, then let go, gives no throw. */
  release(idle: number): void {
    const h = this.hand;
    this.hand = null;
    if (!h) return;
    const d = this.drumAt(h.c, h.r);
    const speed = idle > 0.09 ? 0 : Math.abs(h.vx) > 1.2 * Math.abs(h.vy) ? h.vx * 0.62 : h.vy;
    if (d?.held) launch(d, speed * this.grain);
  }
  get holding(): boolean {
    return this.hand !== null;
  }

  step(dt: number): boolean {
    this.time += dt;
    let moving = false;
    for (const d of this.drums) {
      const want = d === this.over || d.held ? 1 : 0;
      d.warm += (want - d.warm) * (1 - Math.exp(-dt / (want ? 0.05 : 0.3)));
      if (Math.abs(want - d.warm) < 0.01) d.warm = want;
      if (stepDrum(d, dt) || d.warm !== want) moving = true;
    }
    return moving;
  }
  /** Everything where it belongs, at once. */
  settle(): void {
    this.title((d) => Object.assign(d, { at: 0, plan: [], run: null }));
    for (const d of this.drums) stepDrum(d, 10);
  }
}
