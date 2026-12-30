/** The letters as heavy blocks, each on two strings that somebody holds above the picture (pure). Css px and seconds. */
import type { Rng } from "../kit/rng";
import { PIECES } from "./pieces";

const H = 1 / 240;
const TAU = Math.PI * 2;
/** The strings of a block would meet here, this many units above the title: so it hangs straight. */
const MEET = 420;

export interface Line {
  /** Where it is held, and what it is tied to on the block (from its middle). */
  ax: number;
  rx: number;
  ry: number;
  long: number;
  /** Pulled up by somebody (more than 0) or let down. */
  lift: number;
  /** The hand holds it aside here. */
  held: { x: number; y: number } | null;
  /** It trembles: how far, and since when. */
  hum: number;
  age: number;
  phase: number;
  /** The end at the block, and how much of it is slack; for the picture. */
  px: number;
  py: number;
  slack: number;
}

export interface Block {
  x: number;
  y: number;
  turn: number;
  vx: number;
  vy: number;
  vturn: number;
  /** Round its upright axis, and nodding. */
  yaw: number;
  vyaw: number;
  nod: number;
  vnod: number;
  w: number;
  h: number;
  /** Its sides below, from its middle. */
  sides: readonly [number, number];
  line: 0 | 1;
  strings: [Line, Line];
}

export interface Place {
  left: number;
  top: number;
  /** Css px a unit of the picture. */
  k: number;
  /** Where the strings are held, and where the blocks land. */
  above: number;
  floor: number;
}

export class Marionettes {
  readonly blocks: Block[];
  moving = false;
  private rest = 0;

  constructor(readonly at: Place, rng: Rng) {
    const { left, top, k, above } = at;
    const seen = [0, 0];
    this.blocks = PIECES.map(({ box: [l, t, r, b], body = [l, r], holes, line }) => {
      const n = seen[line]++;
      const [cx, cy] = [(l + r) / 2, (t + b) / 2];
      // Cut apart they need a little room.
      const [x, y] = [left + (cx + n * 1.7 - (line ? 6 : 0)) * k, top + cy * k];
      const wide = (holes[1][0] - holes[0][0]) * k;
      const strings = holes.map(([hx, hy]): Line => {
        const [rx, ry] = [(hx - cx) * k, (hy - cy) * k];
        const ax = x + rx * ((above - top + MEET * k) / ((hy + MEET) * k));
        const long = Math.hypot(ax - x - rx, above - y - ry) + (rng() - 0.5) * (r - l < 26 ? 0.022 : 0.055) * wide;
        return { ax, rx, ry, long, lift: 0, held: null, hum: 0, age: 9, phase: rng() * TAU, px: x + rx, py: y + ry, slack: 0 };
      }) as [Line, Line];
      return { x, y, turn: 0, vx: 0, vy: 0, vturn: 0, yaw: 0, vyaw: 0, nod: 0, vnod: 0, w: (r - l) * k, h: (b - t) * k, sides: [(body[0] - cx) * k, (body[1] - cx) * k] as const, line, strings };
    });
    for (let i = 0; i < 700; i++) this.once();
    for (const b of this.blocks) b.vx = b.vy = b.vturn = 0;
    this.moving = false;
  }

  private pull(b: Block, s: Line) {
    const [c, n] = [Math.cos(b.turn), Math.sin(b.turn)];
    const [ox, oy] = [s.rx * c - s.ry * n, s.rx * n + s.ry * c];
    const [px, py] = [b.x + ox, b.y + oy];
    const from = s.held ?? { x: s.ax, y: this.at.above };
    const first = s.held ? Math.hypot(s.held.x - s.ax, s.held.y - this.at.above) : 0;
    const [dx, dy] = [px - from.x, py - from.y];
    const d = Math.hypot(dx, dy) || 1;
    const over = first + d - (s.long - s.lift);
    [s.px, s.py, s.slack] = [px, py, Math.max(0, -over)];
    if (over <= 0) return;
    const [nx, ny] = [dx / d, dy / d];
    const cross = ox * ny - oy * nx;
    const heavy = 12 / (b.w * b.w + b.h * b.h);
    const f = Math.min(over, 5) / (1 + cross * cross * heavy + 0.04);
    b.x -= nx * f;
    b.y -= ny * f;
    b.turn -= cross * f * heavy;
  }

  private land(b: Block) {
    const [c, n] = [Math.cos(b.turn), Math.sin(b.turn)];
    const heavy = 12 / (b.w * b.w + b.h * b.h);
    for (let i = 0; i < 4; i++) {
      const [rx, ry] = [((i & 1) - 0.5) * b.w * 0.94, ((i >> 1) - 0.5) * b.h];
      const [ox, oy] = [rx * c - ry * n, rx * n + ry * c];
      const deep = b.y + oy - this.at.floor;
      if (deep <= 0) continue;
      const f = deep / (1 + ox * ox * heavy);
      b.y -= f;
      b.turn -= ox * f * heavy;
      b.vx *= 0.9;
      b.vturn *= 0.97;
    }
  }

  private once() {
    const g = 1500 * Math.max(0.6, this.at.k);
    let most = 0;
    for (const b of this.blocks) {
      b.vy += g * H;
      const [air, spin] = [Math.exp(-H * 1.7), Math.exp(-H * 2.8)];
      b.vx *= air;
      b.vy *= air;
      b.vturn *= spin;
      const [x, y, turn] = [b.x, b.y, b.turn];
      b.x += b.vx * H;
      b.y += b.vy * H;
      b.turn += b.vturn * H;
      for (let i = 0; i < 2; i++) {
        this.pull(b, b.strings[0]);
        this.pull(b, b.strings[1]);
      }
      this.land(b);
      const [vx, vy, vt] = [(b.x - x) / H, (b.y - y) / H, (b.turn - turn) / H];
      const cap = 1500;
      [b.vx, b.vy, b.vturn] = [Math.max(-cap, Math.min(cap, vx)), Math.max(-cap, Math.min(cap, vy)), Math.max(-14, Math.min(14, vt))];
      const slack = b.strings[0].slack > 3 && b.strings[1].slack > 3;
      b.vyaw += (-Math.sin(Math.max(-1.5, Math.min(1.5, b.yaw * 0.5))) * (slack ? 8 : 30) - b.vyaw * (slack ? 3 : 1.5)) * H;
      b.vnod += (-b.nod * 34 - b.vnod * 2.4) * H;
      b.yaw += b.vyaw * H;
      b.nod += b.vnod * H;
      most = Math.max(most, Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vturn) * 40, Math.abs(b.vyaw) * 14 + Math.abs(b.yaw) * 20, Math.abs(b.vnod) * 14 + Math.abs(b.nod) * 20);
    }
    // Neighbours of a line touch and push each other on.
    for (let i = 1; i < this.blocks.length; i++) {
      const [a, b] = [this.blocks[i - 1], this.blocks[i]];
      // Fallen ones lie over each other.
      if (a.line !== b.line || Math.min(a.strings[0].slack, b.strings[0].slack) > 12) continue;
      const near = a.x + a.sides[1] - b.x - b.sides[0] - 2;
      if (near <= 0) continue;
      const share = b.w / (a.w + b.w);
      const f = Math.min(near, 2) * 0.5;
      a.x -= f * share;
      b.x += f * (1 - share);
      const v = (a.vx - b.vx) * 0.5;
      if (v > 0) {
        a.vx -= v;
        b.vx += v;
        a.vyaw += v * 0.012;
        b.vyaw -= v * 0.012;
      }
    }
    return most;
  }

  step(dt: number): boolean {
    let most = 0;
    for (let t = Math.min(dt, 0.05); t > 1e-6; t -= H) most = this.once();
    let hums = false;
    for (const b of this.blocks) for (const s of b.strings) {
      s.age += dt;
      s.hum *= Math.exp(-dt * 3.4);
      if (s.hum < 0.15) s.hum = 0;
      hums ||= s.hum > 0 || s.held !== null;
    }
    this.rest = most < 2.2 ? this.rest + dt : 0;
    this.moving = hums || this.rest < 0.25;
    if (!this.moving) for (const b of this.blocks) [b.vx, b.vy, b.vturn, b.vyaw, b.vnod] = [0, 0, 0, 0, 0];
    return this.moving;
  }

  wake() {
    this.rest = 0;
    this.moving = true;
  }

  /** A push at a place, as a hand would. */
  hit(b: Block, x: number, y: number, vx: number, vy: number) {
    const [ox, oy] = [x - b.x, y - b.y];
    b.vx += vx;
    b.vy += vy;
    b.vturn += ((ox * vy - oy * vx) * 5) / (b.w * b.w + b.h * b.h);
    b.vyaw += (ox / b.w) * Math.abs(vx) * 0.02 + vx * 0.006;
    b.vnod += vy * 0.006;
    this.wake();
  }

  nearest(x: number, y: number): number {
    let best = 0;
    let least = Infinity;
    this.blocks.forEach((b, i) => {
      const d = Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(y - b.y) - b.h / 2)) + (b.line ? 0 : 4);
      if (d < least) [best, least] = [i, d];
    });
    return best;
  }
}
