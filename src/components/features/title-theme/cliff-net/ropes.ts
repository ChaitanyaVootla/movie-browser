/** Ropes as bands that face us (pure): the shader makes the three twisted strands. Same corners as the mesh stage of `kit/mesh`. */
import { CORNER } from "../kit/mesh/mesh";
import type { Net } from "./net";

/** Wider than the rope: room for its strands and loose fibres. */
const WIDE = 1.5;
/** What a band is, for the shader. */
export const KIND = { upright: 0, rung: 1, tie: 2, line: 3, canvas: 4 } as const;
/** Pieces between two places of the net. */
const FINE = 4;
/** Turns of rope round one crossing, and corners along each. */
const TURNS = 2;
const TURN = 9;
const LINE = 70;
const SLING = 26;
const LEG = 12;
const HITCH = 3;

export class Ropes {
  readonly points: Float32Array<ArrayBuffer>;
  readonly order: number[] = [];
  private at = 0;
  private way = 0;
  private last: [number, number] | null = null;

  constructor(rings: number) {
    this.points = new Float32Array(rings * 2 * CORNER);
  }

  begin(): void {
    this.at = 0;
  }
  /** Where a band begins and ends: only needed once, for the order of the triangles. */
  private join(from: number, to: number, order: number[]): void {
    for (let k = from; k < to - 1; k++) order.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }

  /** `n` places of one rope, asked for one after the other. `round`: 1 its last end is round, 2 both are. */
  band(n: number, kind: number, r: number, seed: number, place: (k: number, out: [number, number, number]) => void, order?: number[], round = 0): void {
    const p: [number, number, number][] = [0, 1, 2].map(() => [0, 0, 0]);
    if (order) this.join(this.at, this.at + n, order);
    this.way = seed * 97;
    this.last = null;
    for (let k = 0; k < n; k++) {
      place(Math.max(0, k - 1), p[0]);
      place(k, p[1]);
      place(Math.min(n - 1, k + 1), p[2]);
      let [tx, ty] = [p[2][0] - p[0][0], p[2][1] - p[0][1]];
      const l = Math.hypot(tx, ty) || 1;
      [tx, ty] = [tx / l, ty / l];
      if (this.last) this.way += Math.hypot(p[1][0] - this.last[0], p[1][1] - this.last[1]);
      this.last = [p[1][0], p[1][1]];
      const end = Math.max(round > 0 && k === n - 1 ? 1 : 0, round > 1 && k === 0 ? 1 : 0);
      const slim = r * (1 - 0.72 * end);
      for (const side of [-1, 1]) {
        const c = (this.at * 2 + (side > 0 ? 1 : 0)) * CORNER;
        const by = side * WIDE * slim;
        this.points.set([p[1][0] - ty * by, p[1][1] + tx * by, p[1][2], tx, ty, 0, side * WIDE, r, this.way, kind + seed * 0.0099, 0], c);
      }
      this.at++;
    }
  }
}

export const ringsOf = (across: number, down: number): number => {
  const [cols, rows] = [(across + 1) / 2, (down + 1) / 2];
  return cols * ((down - 1) * FINE + 1) + rows * ((across - 1) * FINE + 1) + cols * rows * TURNS * TURN + LINE + SLING + 2 * LEG + (HITCH + 2) * TURN;
};

/** A smooth curve through places of the net, `k` in quarters of the way between two. */
function through(net: Net, i: number, j: number, along: "i" | "j", k: number, out: [number, number, number]): void {
  const most = (along === "i" ? net.across : net.down) - 1;
  const s = Math.min(most - 1, Math.floor(k / FINE));
  const t = k / FINE - s;
  const at = (n: number, c: number) => {
    const m = Math.max(0, Math.min(most, n));
    return along === "i" ? net.place(m, j, c) : net.place(i, m, c);
  };
  for (let c = 0; c < 3; c++) {
    const [a, b, d, e] = [at(s - 1, c), at(s, c), at(s + 1, c), at(s + 2, c)];
    out[c] = 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  }
}

/** All ropes of the net: the uprights behind, the rungs before them, and what ties them together on top. */
export function drawNet(ropes: Ropes, net: Net, order?: number[]): void {
  const { r } = net.weave;
  const last = net.across - 1;
  for (let i = 0; i <= last; i += 2) ropes.band((net.down - 1) * FINE + 1, KIND.upright, i === last ? r * 1.2 : r, i + 1, (k, out) => through(net, i, 0, "j", k, out), order);
  for (let j = 0; j < net.down; j += 2) ropes.band(last * FINE + 1, KIND.rung, r, 40 + j, (k, out) => {
    through(net, 0, j, "i", k, out);
    out[2] += r * 0.9;
  }, order, 1);
  for (let j = 0; j < net.down; j += 2) for (let i = 0; i <= last; i += 2) {
    const [x, y, z] = [0, 1, 2].map((c) => net.place(i, j, c));
    const big = i === last ? 1.15 : 1;
    // Every crossing is tied with the same rope, once over it and once round the upright, a little different each time.
    const lean = 0.62 + 0.16 * Math.sin(i * 3.1 + j * 1.7);
    for (let turn = 0; turn < TURNS; turn++) ropes.band(TURN, KIND.tie, r * 0.86, 20 + ((i * 7 + j * 5 + turn * 3) % 17), (k, out) => {
      const t = (k / (TURN - 1)) * 2 - 1;
      const up = Math.sqrt(Math.max(0, 1 - t * t * 0.96));
      const by = (turn - 0.5) * r * 1.5;
      out[0] = x + (t * 1.95 * r + by * lean) * big;
      out[1] = y + (-t * 1.95 * r * lean + by * 0.95) * big;
      out[2] = z + r * (0.6 + 2 * up);
    }, order, 2);
  }
}

export interface Line {
  /** Where it hangs from, how low its knot is, how far that has swung aside. */
  x: number;
  low: number;
  sway: number;
  /** 0 the sling hangs light .. 1 a weight is in it. */
  weight: number;
  /** The sling turns about the rope, radians. */
  turn: number;
  r: number;
}

/** The single rope from above, with a sling at its end. */
export function drawLine(ropes: Ropes, l: Line, order?: number[]): void {
  const { r } = l;
  const [kx, ky] = [l.x + l.sway, l.low];
  const top = Math.min(-40, ky - 60);
  ropes.band(LINE, KIND.line, r, 71, (k, out) => {
    const t = k / (LINE - 1);
    out[0] = l.x + l.sway * t * t;
    out[1] = top + (ky - top) * t;
    out[2] = r * 7;
  }, order);
  // A sling of canvas on two short ropes, wide open like a seat: a weight draws it deep and the ropes straight.
  const [half, legs, deep] = [r * (4.5 - 0.35 * l.weight), r * (7.6 + 0.7 * l.weight), r * (2.7 + 2.9 * l.weight)];
  const [cos, sin, late] = [Math.cos(l.turn), Math.sin(l.turn), l.sway * 0.12];
  ropes.band(SLING, KIND.canvas, r * 1.35, 81, (k, out) => {
    const t = (k / (SLING - 1)) * 2 - 1;
    // Light it hangs as a shallow bow; loaded its sides run straight down and it is round and full below.
    const down = 1 - Math.abs(t) ** (2 + 1.2 * l.weight);
    const w = Math.sign(t) * Math.abs(t) ** (1 - 0.18 * l.weight);
    out[0] = kx + w * half * cos + late * (1 + down);
    out[1] = ky + legs + down * deep;
    out[2] = r * 7 + w * half * sin;
  }, order);
  for (const side of [-1, 1]) {
    ropes.band(LEG, KIND.line, r * 0.9, 73 + side, (k, out) => {
      const t = k / (LEG - 1);
      out[0] = kx + side * t * half * cos + late * t + side * Math.sin(t * Math.PI) * r * 0.5 * (1 - l.weight);
      out[1] = ky + t * (legs + r * 0.5);
      out[2] = r * 7.6 + side * t * half * sin;
    }, order);
    ropes.band(TURN, KIND.line, r * 0.8, 77 + side, (k, out) => {
      const t = (k / (TURN - 1)) * 2 - 1;
      out[0] = kx + side * half * cos + late + t * r * 1.7;
      out[1] = ky + legs + r * 0.2 + t * r * 0.5 * side;
      out[2] = r * 8 + side * half * sin + r * (0.5 + 1.5 * Math.sqrt(1 - t * t * 0.96));
    }, order, 2);
  }
  for (let turn = 0; turn < HITCH; turn++) ropes.band(TURN, KIND.line, r * 0.92, 75 + turn, (k, out) => {
    const t = (k / (TURN - 1)) * 2 - 1;
    const lean = turn === 1 ? -0.55 : 0.4;
    out[0] = kx + t * r * 1.75;
    out[1] = ky + (turn - 1) * r * 1.35 + t * r * lean;
    out[2] = r * 8 + r * (0.5 + 1.6 * Math.sqrt(1 - t * t * 0.96));
  }, order, 2);
}
