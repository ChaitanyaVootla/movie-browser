/** Builds solid metal parts as triangles: turned bodies, toothed rings, bars with rounded ends, coils. Pure. */

export type Vec2 = readonly [number, number];
/** A tooth between its right (clockwise) and left edge, from the foot to the tip. */
export interface Level {
  r: number;
  a: number;
  b: number;
  clean: number;
}

/** What a surface is made of; the shader knows them by number. */
export const MAT = { turned: 0, brushed: 1, flank: 2, bevel: 3, steel: 4, blued: 5, ruby: 6, gilt: 7, spring: 8, screw: 9, plate: 10, hair: 11, bright: 12 } as const;
export type Mat = (typeof MAT)[keyof typeof MAT];

const FLOATS = 8;
const TAU = Math.PI * 2;
/** Direction in which the flat bars were brushed. */
const GRAIN: Vec2 = [0.86, 0.51];

const grown = <T extends Float32Array | Uint8Array | Uint32Array>(from: T, to: T): T => {
  to.set(from);
  return to;
};

export class Mesh {
  private floats = new Float32Array(1 << 20);
  private bytes = new Uint8Array(1 << 19);
  private index = new Uint32Array(1 << 19);
  private used = 0;
  count = 0;
  /** The stretch of the index each part fills: from, to. */
  readonly spans = new Map<number, [number, number]>();
  part = 0;
  /** Middle that turned marks run round (part space). */
  hub: Vec2 = [0, 0];
  /** Scale of `loc` (jewels and screws want their own radius to be 1). */
  unit = 1;

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, mat: Mat, clean = 1): number {
    const grain = mat === MAT.brushed || mat === MAT.plate;
    const u = grain ? -x * GRAIN[1] + y * GRAIN[0] : (x - this.hub[0]) / this.unit;
    const v = grain ? x * GRAIN[0] + y * GRAIN[1] : (y - this.hub[1]) / this.unit;
    const f = this.count * FLOATS;
    if (f + FLOATS > this.floats.length) {
      this.floats = grown(this.floats, new Float32Array(this.floats.length * 2));
      this.bytes = grown(this.bytes, new Uint8Array(this.bytes.length * 2));
    }
    const { floats, bytes } = this;
    floats[f] = x;
    floats[f + 1] = y;
    floats[f + 2] = z;
    floats[f + 3] = nx;
    floats[f + 4] = ny;
    floats[f + 5] = nz;
    floats[f + 6] = u;
    floats[f + 7] = v;
    const b = this.count * 4;
    bytes[b] = this.part;
    bytes[b + 1] = mat;
    bytes[b + 2] = Math.round(Math.max(0, Math.min(1, clean)) * 255);
    return this.count++;
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.face(a, b, c);
    this.face(a, c, d);
  }

  private face(a: number, b: number, c: number): void {
    if (this.used + 3 > this.index.length) this.index = grown(this.index, new Uint32Array(this.index.length * 2));
    this.index[this.used++] = a;
    this.index[this.used++] = b;
    this.index[this.used++] = c;
    const span = this.spans.get(this.part);
    if (span) span[1] = this.used;
    else this.spans.set(this.part, [this.used - 3, this.used]);
  }

  /** Turned body: a cross-section of [radius, z, cleanness] seen from inside top over the outside to inside bottom. */
  lathe(section: readonly (readonly [number, number, number?])[], mat: Mat | readonly Mat[], seg = 48, at: Vec2 = [0, 0]): void {
    for (let i = 0; i + 1 < section.length; i++) {
      const [r0, z0, c0 = 1] = section[i];
      const [r1, z1, c1 = 1] = section[i + 1];
      const len = Math.hypot(r1 - r0, z1 - z0);
      if (len < 1e-4) continue;
      const [nr, nz] = [-(z1 - z0) / len, (r1 - r0) / len];
      const m = typeof mat === "number" ? mat : mat[Math.min(i, mat.length - 1)];
      let last: [number, number] | null = null;
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * TAU;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        const a = this.vertex(at[0] + r0 * c, at[1] + r0 * s, z0, nr * c, nr * s, nz, m, c0);
        const b = this.vertex(at[0] + r1 * c, at[1] + r1 * s, z1, nr * c, nr * s, nz, m, c1);
        if (last) this.quad(last[0], last[1], b, a);
        last = [a, b];
      }
    }
  }

  /** The teeth of a wheel and the ring they stand on, down to radius `inner`. */
  teeth(n: number, levels: readonly Level[], inner: number, z0: number, z1: number, bevel: number, face: Mat, side: Mat, edge: Mat): void {
    const step = TAU / n;
    const polar = (r: number, t: number): Vec2 => [r * Math.cos(t), r * Math.sin(t)];
    const top = levels.length - 1;
    // One period of the outline, anticlockwise: up the right flank, over the tip, down the left one, the foot between.
    const line: { p: Vec2; clean: number }[] = [
      ...levels.map((l) => ({ p: polar(l.r, -l.a), clean: l.clean })),
      ...levels.map((l) => ({ p: polar(l.r, l.b), clean: l.clean })).reverse(),
    ];
    const gapFrom = levels[0].b;
    const gapTo = step - levels[0].a;
    line.push({ p: polar(levels[0].r, (gapFrom + gapTo) / 2), clean: 0 });
    const m = line.length;
    const turn = (p: Vec2, t: number): Vec2 => [p[0] * Math.cos(t) - p[1] * Math.sin(t), p[0] * Math.sin(t) + p[1] * Math.cos(t)];
    const at = (i: number): Vec2 => (i < 0 ? turn(line[i + m].p, -step) : i >= m ? turn(line[i - m].p, step) : line[i].p);
    const normals = line.map((_, i) => {
      const [p, q, r] = [at(i - 1), at(i), at(i + 1)];
      const e = (a: Vec2, b: Vec2): Vec2 => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      };
      const [u, v] = [e(p, q), e(q, r)];
      const l = Math.hypot(u[0] + v[0], u[1] + v[1]) || 1;
      return [(u[0] + v[0]) / l, (u[1] + v[1]) / l] as Vec2;
    });
    const inset = line.map(({ p }, i): Vec2 => [p[0] - normals[i][0] * bevel, p[1] - normals[i][1] * bevel]);
    const d = Math.SQRT1_2;
    for (let j = 0; j < n; j++) {
      const t = j * step;
      const wallTop: number[] = [];
      const wallFoot: number[] = [];
      const cutLow: number[] = [];
      const cutHigh: number[] = [];
      const front: number[] = [];
      const back: number[] = [];
      for (let i = 0; i <= m; i++) {
        const k = i % m;
        const w = t + (i === m ? step : 0);
        const p = turn(line[k].p, w);
        const q = turn(inset[k], w);
        const nn = turn(normals[k], w);
        const c = line[k].clean;
        wallTop.push(this.vertex(p[0], p[1], z1 - bevel, nn[0], nn[1], 0, side, 0.12 + c * 0.88));
        wallFoot.push(this.vertex(p[0], p[1], z0, nn[0], nn[1], 0, side, 0.05 + c * 0.5));
        cutLow.push(this.vertex(p[0], p[1], z1 - bevel, nn[0] * d, nn[1] * d, d, edge, 0.2 + c * 0.8));
        cutHigh.push(this.vertex(q[0], q[1], z1, nn[0] * d, nn[1] * d, d, edge, 0.3 + c * 0.7));
        front.push(this.vertex(q[0], q[1], z1, 0, 0, 1, face, 0.3 + c * 0.7));
        back.push(this.vertex(p[0], p[1], z0, 0, 0, -1, face, 0.3 + c * 0.6));
      }
      for (let i = 0; i < m; i++) {
        this.quad(wallFoot[i], wallFoot[i + 1], wallTop[i + 1], wallTop[i]);
        this.quad(cutLow[i], cutLow[i + 1], cutHigh[i + 1], cutHigh[i]);
      }
      const across = (l: number) => 2 * top + 1 - l;
      for (const cap of [front, back]) for (let l = 0; l < top; l++) this.quad(cap[l], cap[across(l)], cap[across(l + 1)], cap[l + 1]);
      // The ring under the teeth, clean again a little further in.
      const feet = [0, 2 * top + 1, 2 * top + 2, m];
      const mid = Math.max(inner + (levels[0].r - inner) * 0.35, levels[0].r - 3.2);
      for (const [cap, z, nz] of [[front, z1, 1], [back, z0, -1]] as const) {
        const rings = feet.map((f) => {
          const i = f % m;
          const a = Math.atan2(inset[i][1], inset[i][0]) + t + (f === m ? step : 0);
          return [mid, inner].map((r) => this.vertex(r * Math.cos(a), r * Math.sin(a), z, 0, 0, nz, face, 1));
        });
        for (let i = 0; i < 3; i++) {
          this.quad(rings[i][0], rings[i + 1][0], cap[feet[i + 1]], cap[feet[i]]);
          this.quad(rings[i][1], rings[i + 1][1], rings[i + 1][0], rings[i][0]);
        }
      }
    }
  }

  /** A flat bar along `path` (x, y, half width), cut off at an angle all round. */
  bar(path: readonly (readonly [number, number, number])[], z0: number, z1: number, bevel: number, face: Mat, side: Mat, edge: Mat): void {
    const n = path.length;
    const row = (sign: 1 | -1) =>
      path.map(([x, y, w], i) => {
        const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(n - 1, i + 1)]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [nx, ny] = [(-(b[1] - a[1]) / l) * sign, ((b[0] - a[0]) / l) * sign];
        return { x: x + nx * w, y: y + ny * w };
      });
    const outline = [...row(-1), ...row(1).reverse()];
    const m = outline.length;
    const edgeNormal = (i: number): Vec2 | null => {
      const [a, b] = [outline[(i + m) % m], outline[(i + 1 + m) % m]];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      return l < 1e-3 ? null : [(b.y - a.y) / l, -(b.x - a.x) / l];
    };
    const normalAt = (i: number): Vec2 => {
      let [u, v] = [edgeNormal(i - 1), edgeNormal(i)];
      u ??= edgeNormal(i - 2) ?? v;
      v ??= edgeNormal(i + 1) ?? u;
      if (!u || !v) return [0, 0];
      const l = Math.hypot(u[0] + v[0], u[1] + v[1]) || 1;
      return [(u[0] + v[0]) / l, (u[1] + v[1]) / l];
    };
    const d = Math.SQRT1_2;
    const ids = outline.map((p, i) => {
      const [nx, ny] = normalAt(i);
      const cut = Math.min(bevel, path[i < n ? i : m - 1 - i][2] * 0.9);
      const [qx, qy] = [p.x - nx * cut, p.y - ny * cut];
      return [
        this.vertex(p.x, p.y, z0, nx, ny, 0, side, 0.25),
        this.vertex(p.x, p.y, z1 - bevel, nx, ny, 0, side, 0.9),
        this.vertex(p.x, p.y, z1 - bevel, nx * d, ny * d, d, edge),
        this.vertex(qx, qy, z1, nx * d, ny * d, d, edge),
        this.vertex(qx, qy, z1, 0, 0, 1, face),
        this.vertex(p.x, p.y, z0, 0, 0, -1, face, 0.6),
      ];
    });
    for (let i = 0; i < m; i++) {
      const [a, b] = [ids[i], ids[(i + 1) % m]];
      this.quad(a[0], b[0], b[1], a[1]);
      this.quad(a[2], b[2], b[3], a[3]);
    }
    for (let i = 0; i + 1 < n; i++) {
      const [r0, r1, l0, l1] = [ids[i], ids[i + 1], ids[m - 1 - i], ids[m - 2 - i]];
      this.quad(r0[4], r1[4], l1[4], l0[4]);
      this.quad(r0[5], r1[5], l1[5], l0[5]);
    }
  }

  /** A round pin from one point to another. */
  pin(from: readonly [number, number, number], to: readonly [number, number, number], r0: number, r1: number, mat: Mat, seg = 10): void {
    const ax = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const l = Math.hypot(ax[0], ax[1], ax[2]) || 1;
    const w = ax.map((v) => v / l);
    const u = Math.abs(w[2]) < 0.9 ? [w[1], -w[0], 0] : [1, 0, 0];
    const ul = Math.hypot(u[0], u[1], u[2]);
    const [ux, uy, uz] = u.map((v) => v / ul);
    const [vx, vy, vz] = [w[1] * uz - w[2] * uy, w[2] * ux - w[0] * uz, w[0] * uy - w[1] * ux];
    const centre = this.vertex(to[0], to[1], to[2], w[0], w[1], w[2], mat);
    let last: number[] | null = null;
    for (let k = 0; k <= seg; k++) {
      const [c, s] = [Math.cos((k / seg) * TAU), Math.sin((k / seg) * TAU)];
      const n = [ux * c + vx * s, uy * c + vy * s, uz * c + vz * s];
      const a = this.vertex(from[0] + n[0] * r0, from[1] + n[1] * r0, from[2] + n[2] * r0, n[0], n[1], n[2], mat, 0.6);
      const b = this.vertex(to[0] + n[0] * r1, to[1] + n[1] * r1, to[2] + n[2] * r1, n[0], n[1], n[2], mat);
      const e = this.vertex(to[0] + n[0] * r1, to[1] + n[1] * r1, to[2] + n[2] * r1, w[0], w[1], w[2], mat);
      if (last) {
        this.quad(last[0], a, b, last[1]);
        this.face(last[2], e, centre);
      }
      last = [a, b, e];
    }
  }

  /** A flat strip of steel standing on edge; where it runs is worked out in the shader. x = share of its length, y = side. */
  ribbon(steps: number, z0: number, z1: number, mat: Mat): void {
    let last: number[] | null = null;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const ids = [
        this.vertex(u, -1, z1, 0, 0, 1, mat),
        this.vertex(u, 1, z1, 0, 0, 1, mat),
        this.vertex(u, 1, z1, 1, 0, 0, mat, 0.9),
        this.vertex(u, 1, z0, 1, 0, 0, mat, 0.15),
        this.vertex(u, -1, z1, -1, 0, 0, mat, 0.9),
        this.vertex(u, -1, z0, -1, 0, 0, mat, 0.15),
      ];
      if (last) {
        this.quad(last[0], ids[0], ids[1], last[1]);
        this.quad(last[2], ids[2], ids[3], last[3]);
        this.quad(last[4], ids[4], ids[5], last[5]);
      }
      last = ids;
    }
  }

  pack(): { floats: Float32Array; bytes: Uint8Array; index: Uint32Array; spans: ReadonlyMap<number, [number, number]> } {
    return { floats: this.floats.subarray(0, this.count * FLOATS), bytes: this.bytes.subarray(0, this.count * 4), index: this.index.subarray(0, this.used), spans: this.spans };
  }
}

/** A finger from `from` (its broad foot) to `to` (its round eye): x, y, half width. `bow` bends it sideways. */
export function finger(from: Vec2, to: Vec2, foot: number, eye: number, waist: number, bow = 0, steps = 34): [number, number, number][] {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const out: [number, number, number][] = [];
  const round = (s: number, r: number) => (Math.abs(s) < r ? Math.sqrt(r * r - s * s) : 0);
  for (let i = 0; i <= steps; i++) {
    // Close together at the round ends, wide apart in the middle.
    const c = 0.5 - 0.5 * Math.cos((i / steps) * Math.PI);
    const s = -foot + c * (l + foot + eye);
    const t = Math.max(0, Math.min(1, s / l));
    const mid = s <= 0 || s >= l ? 0 : waist + (Math.max(foot, eye) * 0.28 - waist * 0.2) * (2 * t - 1) ** 6;
    const bend = 4 * bow * t * (1 - t);
    // The widest wins, with a soft hollow where they meet.
    const parts = [round(s, foot), round(s - l, eye), mid].sort((a, b) => b - a);
    const k = 0.35 * waist;
    const h = Math.max(0, k - (parts[0] - parts[1])) / k;
    out.push([from[0] + ux * s - uy * bend, from[1] + uy * s + ux * bend, i === 0 || i === steps ? 0 : parts[0] + h * h * k * 0.5]);
  }
  return out;
}
