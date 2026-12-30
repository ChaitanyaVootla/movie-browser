/** Plain vertex lists for the two moving kinds of things: round ones (ribbons and lumps) and flat cards. No GL here. */
import { CARD_FLOATS, LUMP_FLOATS } from "./things.glsl";

export type Tone = readonly [number, number, number];
export interface Stop {
  x: number;
  y: number;
  /** Half width. */
  w: number;
  tone: Tone;
}

class List {
  data: Float32Array;
  used = 0;
  constructor(readonly stride: number, vertices: number) {
    this.data = new Float32Array(stride * vertices);
  }
  /** Vertices written so far. */
  get count(): number {
    return this.used / this.stride;
  }
  clear(): void {
    this.used = 0;
  }
  /** Room for so many more numbers? */
  protected fits(numbers: number): boolean {
    return this.used + numbers <= this.data.length;
  }
  /** Four corners in the order of a Z are written as a, b, c, _, _, d: this makes the two triangles of them. */
  protected square(): void {
    const { data, stride, used } = this;
    data.copyWithin(used + stride * 3, used + stride * 2, used + stride * 3);
    data.copyWithin(used + stride * 4, used + stride, used + stride * 2);
    this.used += stride * 6;
  }
}

export class Lumps extends List {
  constructor(vertices: number) {
    super(LUMP_FLOATS, vertices);
  }
  /** A rounded band along the stops. `gloss` over 1 = metal of its own colour. */
  ribbon(stops: readonly Stop[], gloss: number, alpha = 1): void {
    const n = stops.length;
    const d = this.data;
    const [stride, row] = [this.stride, this.stride * 2];
    if (n < 2 || this.used + (n - 1) * row * 3 > d.length) return;
    // Two triangles from one stop to the next; written straight into the list, it runs hundreds of times a frame.
    for (let i = 0; i < n; i++) {
      const [a, b, s] = [stops[i > 0 ? i - 1 : 0], stops[i < n - 1 ? i + 1 : i], stops[i]];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const [px, py] = [-(b.y - a.y) / l, (b.x - a.x) / l];
      // A hair wider than it is, so that its soft edge has room.
      const w = s.w + 0.35;
      const at = i === 0 ? this.used : this.used + stride * 5;
      for (let side = -1; side < 2; side += 2) {
        let o = i === 0 ? (side < 0 ? at : at + stride) : side > 0 ? at : at - stride * 3;
        const first = o;
        d[o++] = s.x + px * w * side;
        d[o++] = s.y + py * w * side;
        d[o++] = side;
        d[o++] = 0;
        d[o++] = px;
        d[o++] = py;
        d[o++] = s.tone[0];
        d[o++] = s.tone[1];
        d[o++] = s.tone[2];
        d[o++] = gloss;
        d[o] = alpha;
        if (i > 0 && side < 0) d.copyWithin(first + stride, first, first + stride);
      }
      if (i === 0) continue;
      // Corners: last left, last right, left, left, last right, right.
      d.copyWithin(this.used + stride * 4, this.used + stride, this.used + row);
      const from = this.used;
      this.used += row * 3;
      if (i === n - 1) break;
      d.copyWithin(this.used, from + stride * 2, from + stride * 3);
      d.copyWithin(this.used + stride, from + stride * 5, from + stride * 6);
    }
  }
  /** An egg: `long` is its half length along (dx, dy), `r` its half width. */
  lump(x: number, y: number, r: number, long: number, dx: number, dy: number, tone: Tone, gloss: number, alpha = 1): void {
    const l = Math.hypot(dx, dy) || 1;
    const [ax, ay] = [dx / l, dy / l];
    const [px, py] = [ay, -ax];
    const d = this.data;
    if (!this.fits(this.stride * 6)) return;
    for (let i = 0; i < 4; i++) {
      const [side, cap] = [i % 2 ? 1 : -1, i < 2 ? -1 : 1];
      let o = this.used + this.stride * (i === 3 ? 5 : i);
      d[o++] = x + px * r * side + ax * long * cap;
      d[o++] = y + py * r * side + ay * long * cap;
      d[o++] = side;
      d[o++] = cap;
      d[o++] = px;
      d[o++] = py;
      d[o++] = tone[0];
      d[o++] = tone[1];
      d[o++] = tone[2];
      d[o++] = gloss;
      d[o] = alpha;
    }
    this.square();
  }
}

export type Corner = readonly [x: number, y: number, u: number, v: number];
export class Cards extends List {
  constructor(vertices: number) {
    super(CARD_FLOATS, vertices);
  }
  /** Corners in the order of a Z. */
  card(a: Corner, b: Corner, c: Corner, d: Corner, own: readonly [number, number, number, number]): void {
    if (!this.fits(this.stride * 6)) return;
    [a, b, c, d].forEach((p, i) => {
      const o = this.used + this.stride * (i === 3 ? 5 : i);
      this.data.set(p, o);
      this.data.set(own, o + 4);
    });
    this.square();
  }
}
