/**
 * One sheet of silk as the play knows it: who holds it where, and where its points were a moment ago (the graphics card
 * moves them, `sim.ts`, and tells us afterwards). Screen space in CSS pixels: x right, y down, z towards us. Pure.
 */
import type { Pleat } from "./stage";

/** One point of the sheet somebody holds; it takes its neighbours along when `wide` is over 0 (a pinch). */
export interface Hold {
  node: number;
  x: number;
  y: number;
  z: number;
  wide: number;
  /** The edge gathered in folds round the point; without it a pinch. */
  pleat?: Pleat;
}
export interface Held extends Hold {
  fromX: number;
  fromY: number;
  fromZ: number;
}
export const MOST_HOLDS = 6;

/** What the air and the stage do to it this frame. */
export interface Air {
  gravity: number;
  /** Air that slows the sheet down along itself, and across its face (1/s). */
  drag: number;
  billow: number;
  /** A soft draught against the wall (px/s²). */
  press: number;
  windX: number;
  windY: number;
  windZ: number;
  /** The boards it may fall on. */
  floor: number;
  /** Whether the faces are out of bounds. */
  wall: boolean;
  /** 1 = moves freely, 0 = stands still. */
  ease: number;
  /** Seconds between two looks at where the points are: a look costs more than a step. */
  every: number;
}

export class Sheet {
  readonly n: number;
  /** x, y, z and whether it is free (1) or held (0), for every point, as last seen. */
  p: Float32Array;
  private was: Float32Array;
  /** The points were put somewhere by us and must be sent up. */
  laid = false;
  /** How often the points were seen. */
  looks = 0;
  /** Around all points, as last seen. */
  readonly box = { left: 0, top: 0, right: 0, bottom: 0 };
  /** How hard threads resist being pushed together: 1 = cloth, near 0 = a ball of it that may open. */
  push = 1;
  /** 1 = its full size; smaller, and it is drawn together into a fist. */
  size = 1;
  held: Held[] = [];
  /** A puff of air at a place: x, y, reach, and how fast it makes things there. */
  readonly gust = new Float32Array(6);

  constructor(
    readonly nx: number,
    readonly ny: number,
    /** Size of the sheet when it lies flat. */
    readonly width: number,
    readonly height: number,
  ) {
    this.n = nx * ny;
    this.p = new Float32Array(this.n * 4);
    this.was = new Float32Array(this.n * 4);
  }

  node(u: number, v: number): number {
    return Math.round(v * (this.ny - 1)) * this.nx + Math.round(u * (this.nx - 1));
  }

  /** Puts the sheet somewhere, at rest. */
  lay(at: (u: number, v: number) => readonly [number, number, number]): void {
    for (let j = 0, k = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++, k += 4) this.p.set([...at(i / (this.nx - 1), j / (this.ny - 1)), 1], k);
    this.held = [];
    this.laid = true;
    this.bound();
  }
  private bound(): void {
    const { p, box } = this;
    this.looks++;
    [box.left, box.top, box.right, box.bottom] = [1e9, 1e9, -1e9, -1e9];
    for (let k = 0; k < p.length; k += 4) {
      const x = p[k];
      const y = p[k + 1];
      if (x < box.left) box.left = x;
      if (x > box.right) box.right = x;
      if (y < box.top) box.top = y;
      if (y > box.bottom) box.bottom = y;
    }
  }

  /** A buffer to write the next sight of the points into; `see` makes it the current one. */
  get next(): Float32Array {
    return this.was;
  }
  see(): void {
    [this.p, this.was] = [this.was, this.p];
    this.bound();
  }

  /** Who holds it now. A hold that was there before moves over the coming step, a new one takes the point where it is. */
  hold(list: readonly Hold[]): void {
    this.held = list.slice(0, MOST_HOLDS).map((h) => {
      const old = this.held.find((o) => o.node === h.node);
      const k = h.node * 4;
      return { ...h, fromX: old?.x ?? this.p[k], fromY: old?.y ?? this.p[k + 1], fromZ: old?.z ?? this.p[k + 2] };
    });
  }

  /** How much longer than it is the sheet is pulled at a held point: 1 = slack. */
  strain(node: number): number {
    const { nx, ny, p } = this;
    const i = node % nx;
    const j = (node / nx) | 0;
    let most = 0;
    for (const [di, dj] of [[4, 0], [-4, 0], [0, 4], [4, 4], [-4, 4]] as const) {
      const [a, b] = [i + di, j + dj];
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const k = (b * nx + a) * 4;
      const rest = Math.hypot((di * this.width) / (nx - 1), (dj * this.height) / (ny - 1));
      most = Math.max(most, Math.hypot(p[k] - p[node * 4], p[k + 1] - p[node * 4 + 1], p[k + 2] - p[node * 4 + 2]) / rest);
    }
    return most;
  }

  /** The point nearest to a place on the screen, the front one where several lie over each other. */
  nearest(x: number, y: number): { node: number; far: number } {
    const p = this.p;
    let node = 0;
    let best = 1e12;
    for (let k = 0; k < p.length; k += 4) {
      const dx = p[k] - x;
      const dy = p[k + 1] - y;
      const score = dx * dx + dy * dy - p[k + 2];
      if (score < best) [best, node] = [score, k / 4];
    }
    return { node, far: Math.hypot(p[node * 4] - x, p[node * 4 + 1] - y) };
  }
  /** Whether a place is within `reach` of the sheet. */
  near(x: number, y: number, reach: number): boolean {
    const b = this.box;
    if (x < b.left - reach || x > b.right + reach || y < b.top - reach || y > b.bottom + reach) return false;
    return this.nearest(x, y).far < reach;
  }

  puff(x: number, y: number, reach: number, dx: number, dy: number, dz: number): void {
    this.gust.set([x, y, reach, this.gust[3] + dx, this.gust[4] + dy, this.gust[5] + dz]);
  }
}
