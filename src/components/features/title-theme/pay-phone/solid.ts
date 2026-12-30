/**
 * Hard bodies that stand on the still's own ground: a builder for bevelled meshes, the camera that took the still, the
 * sun's shadow map and dust. Metres; x right, y up, z towards us; the origin is the place where the thing stands.
 * Shared by pay-phone and pocket-building; what a material looks like is the prop's own GLSL (solid.glsl.ts).
 */
import type { Point, Rng } from "../kit";
import { OWN_UNIT, type Values } from "../ring-mail/gl";
import type { Room } from "../ring-mail/host";

export type Three = readonly [number, number, number];
const NUMBERS = 12;
const TURN = Math.PI * 2;

/** Collects triangles: place, normal, where on its face (u, v, half width, half height), material and bone. */
export class Solid {
  readonly at: number[] = [];
  readonly order: number[] = [];

  private corner(p: Three, n: Three, uv: readonly [number, number, number, number], look: number, bone: number): void {
    this.at.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], uv[2], uv[3], look, bone);
  }

  /** A box with round edges, `half` its half size. */
  box(c: Three, half: Three, round: number, look: number, bone = 0, turn = 0): void {
    const r = Math.min(round, half[0], half[1], half[2]);
    const steps = (h: number) => [-h, -h + r * 0.42, -h + r, h - r, h - r * 0.42, h];
    const [co, si] = [Math.cos(turn), Math.sin(turn)];
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      const [us, vs] = [steps(half[a]), steps(half[b])];
      const first = this.at.length / NUMBERS;
      for (const v of vs) for (const u of us) {
        const q = [0, 0, 0];
        [q[axis], q[a], q[b]] = [side * half[axis], u, v];
        const core = q.map((x, i) => Math.max(-half[i] + r, Math.min(half[i] - r, x)));
        const d = q.map((x, i) => x - core[i]);
        const l = Math.hypot(d[0], d[1], d[2]) || 1;
        const n = d.map((x) => x / l);
        const p = core.map((x, i) => x + n[i] * r);
        // The face's own axes: across first, then up.
        const uv: [number, number, number, number] = axis === 0 ? [v, u, half[2], half[1]] : axis === 1 ? [v, u, half[0], half[2]] : [u, v, half[0], half[1]];
        this.corner([c[0] + co * p[0] + si * p[2], c[1] + p[1], c[2] - si * p[0] + co * p[2]], [co * n[0] + si * n[2], n[1], -si * n[0] + co * n[2]], uv, look, bone);
      }
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
        const k = first + j * 6 + i;
        this.order.push(k, k + 1, k + 6, k + 1, k + 7, k + 6);
      }
    }
  }

  /** Any surface f(u, v), u and v 0..1; its normal looks along du x dv, or the other way with `flip`. */
  skin(f: (u: number, v: number) => Three, nu: number, nv: number, size: readonly [number, number], look: number, bone = 0, flip = false): void {
    const first = this.at.length / NUMBERS;
    const e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [u, v] = [i / nu, j / nv];
      const [a, b, c, d] = [f(u - e, v), f(u + e, v), f(u, Math.max(0, v - e)), f(u, Math.min(1, v + e))];
      const [x, y] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]];
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const l = (Math.hypot(n[0], n[1], n[2]) || 1) * (flip ? -1 : 1);
      this.corner(f(u, v), [n[0] / l, n[1] / l, n[2] / l], [(u * 2 - 1) * size[0], (v * 2 - 1) * size[1], size[0], size[1]], look, bone);
      if (i < nu && j < nv) {
        const k = first + j * (nu + 1) + i;
        this.order.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1);
      }
    }
  }

  /** Turned on a lathe: [radius, height] along `axis`, sharp where a point stands twice. */
  lathe(c: Three, axis: 0 | 1 | 2, profile: readonly (readonly [number, number])[], look: number, bone = 0, sides = 20): void {
    for (let k = 0; k + 1 < profile.length; k++) {
      const [a, b] = [profile[k], profile[k + 1]];
      this.skin((u, v) => {
        const [r, h] = [Math.max(1e-4, a[0] + (b[0] - a[0]) * v), a[1] + (b[1] - a[1]) * v];
        const [x, y] = [Math.cos(u * TURN) * r, Math.sin(u * TURN) * r];
        return axis === 0 ? [c[0] + h, c[1] + x, c[2] + y] : axis === 1 ? [c[0] + y, c[1] + h, c[2] + x] : [c[0] + x, c[1] + y, c[2] + h];
      }, sides, 1, [a[0] * Math.PI, Math.abs(b[1] - a[1]) / 2], look, bone);
    }
  }

  /** A round bar along places. */
  bar(way: readonly Three[], radius: number, look: number, bone = 0, sides = 8, steps = way.length - 1): void {
    this.skin((u, v) => around(way, v, u * TURN, radius), sides, steps, [radius * Math.PI, lengthOf(way) / 2], look, bone);
  }

  get count(): number {
    return this.order.length;
  }
}

export const lengthOf = (way: readonly Three[]): number => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - way[i][0], p[1] - way[i][1], p[2] - way[i][2]), 0);

/** A place on a round bar: `v` along it (0..1), `angle` round it. */
export function around(way: readonly Three[], v: number, angle: number, radius: number): Three {
  const n = way.length - 1;
  const at = (t: number): Three => {
    const u = Math.max(0, Math.min(n - 1e-6, t * n));
    const i = Math.floor(u);
    const f = u - i;
    const [p0, p1, p2, p3] = [way[Math.max(0, i - 1)], way[i], way[i + 1], way[Math.min(n, i + 2)]];
    const c = (k: 0 | 1 | 2) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f);
    return [c(0), c(1), c(2)];
  };
  const [p, q] = [at(v - 0.004), at(v + 0.004)];
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const t = d.map((x) => x / l);
  // Two directions across it; seldom along z.
  const s = Math.hypot(t[0], t[1]) > 0.1 ? [-t[1], t[0], 0] : [1, 0, 0];
  const sl = Math.hypot(s[0], s[1], s[2]);
  const a = s.map((x) => x / sl);
  const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
  const c = at(v);
  const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
  return [c[0] + a[0] * x + b[0] * y, c[1] + a[1] * x + b[1] * y, c[2] + a[2] * x + b[2] * y];
}

/** The camera of the still. */
export interface Eye {
  /** Focal length, css px. */
  f: number;
  /** Css px of one metre where the thing stands. */
  scale: number;
  /** The place on the ground, css px. */
  foot: Point;
  /** Horizon and middle of the still, css px. */
  horizon: number;
  middle: number;
}

/** Three rows of a rigid (and evenly scaled) movement: turn about x, then z, then y, then size and place. */
export function bone(place: Three, turnX = 0, turnY = 0, turnZ = 0, size = 1): number[] {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(turnX), Math.sin(turnX), Math.cos(turnY), Math.sin(turnY), Math.cos(turnZ), Math.sin(turnZ)];
  // z(turnZ) * x(turnX), then y(turnY).
  const m = [
    [cz, -sz * cx, sz * sx],
    [sz, cz * cx, -cz * sx],
    [0, sx, cx],
  ];
  const r = [
    m[0].map((v, i) => cy * v + sy * m[2][i]),
    m[1],
    m[2].map((v, i) => -sy * m[0][i] + cy * v),
  ];
  return r.flatMap((row, i) => [...row.map((v) => v * size), place[i]]);
}
/** `outer` after `inner`. */
export function join(outer: readonly number[], inner: readonly number[]): number[] {
  const out: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    let v = c === 3 ? outer[r * 4 + 3] : 0;
    for (let k = 0; k < 3; k++) v += outer[r * 4 + k] * inner[k * 4 + c];
    out.push(v);
  }
  return out;
}
export const moved = (b: readonly number[], p: Three): Three => [0, 1, 2].map((r) => b[r * 4] * p[0] + b[r * 4 + 1] * p[1] + b[r * 4 + 2] * p[2] + b[r * 4 + 3]) as unknown as Three;

export class Camera {
  /** How far away and how high the eye is. */
  readonly far: number;
  readonly high: number;
  readonly side: number;
  constructor(readonly eye: Eye) {
    this.far = eye.f / eye.scale;
    this.high = (eye.foot.y - eye.horizon) / eye.scale;
    this.side = (eye.foot.x - eye.middle) / eye.scale;
  }
  /** World to css px, and how many px a metre has there. */
  see(p: Three): Point & { scale: number } {
    const { f, horizon, middle } = this.eye;
    const scale = f / Math.max(0.05, this.far - p[2]);
    return { x: middle + (this.side + p[0]) * scale, y: horizon - (p[1] - this.high) * scale, scale };
  }
  /** Where the ray through a css px meets the upright plane at depth z, or the ground. */
  onPlane(x: number, y: number, z: number): Three {
    const scale = this.eye.f / (this.far - z);
    return [(x - this.eye.middle) / scale - this.side, this.high - (y - this.eye.horizon) / scale, z];
  }
  onGround(x: number, y: number): Three {
    const scale = Math.max(1, y - this.eye.horizon) / this.high;
    return [(x - this.eye.middle) / scale - this.side, 0, this.far - this.eye.f / scale];
  }
  get values(): Values {
    const { f, horizon, middle } = this.eye;
    return { uCam: [f, this.far, horizon, middle], uEyeAt: [-this.side, this.high, this.far] };
  }
}

const SHADE = OWN_UNIT;
const MAP = 1024;

export interface Mesh {
  array: WebGLVertexArrayObject | null;
  count: number;
}

/** A mesh that is written anew while it moves (cord, coins). */
export class LiveMesh implements Mesh {
  count = 0;
  readonly array: WebGLVertexArrayObject | null;
  private readonly at: WebGLBuffer | null;
  private readonly order: WebGLBuffer | null;
  constructor(private readonly room: Room, most: number) {
    const { gl, store } = room;
    this.at = store.buffer(gl.ARRAY_BUFFER, most * NUMBERS * 4, gl.DYNAMIC_DRAW);
    this.order = store.buffer(gl.ELEMENT_ARRAY_BUFFER, most * 6 * 2, gl.DYNAMIC_DRAW);
    this.array = vertices(room, this.at, this.order);
  }
  write(solid: Solid): void {
    const { gl } = this.room;
    this.count = solid.count;
    if (!this.count) return;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.at);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(solid.at));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.order);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, new Uint16Array(solid.order));
  }
}

function vertices({ gl, store }: Room, at: WebGLBuffer | null, order: WebGLBuffer | null): WebGLVertexArrayObject | null {
  return store.array((attribute) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, at);
    attribute(0, 3, NUMBERS, 0);
    attribute(1, 3, NUMBERS, 3);
    attribute(2, 4, NUMBERS, 6);
    attribute(3, 2, NUMBERS, 10);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  });
}

export function meshOf(room: Room, solid: Solid): Mesh {
  const { gl, store } = room;
  gl.bindVertexArray(null);
  const at = store.buffer(gl.ARRAY_BUFFER, new Float32Array(solid.at), gl.STATIC_DRAW);
  const order = store.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(solid.order), gl.STATIC_DRAW);
  return { array: vertices(room, at, order), count: solid.count };
}

/** Dust in the air and grains on the way: world place, size, what is left of them. */
export class Dust {
  static readonly MOST = 220;
  private readonly bits: { p: number[]; v: number[]; r: number; grow: number; life: number; age: number; seed: number; grain: boolean }[] = [];
  readonly data = new Float32Array(Dust.MOST * 8);
  count = 0;
  constructor(private readonly rng: Rng) {}
  add(p: Three, v: Three, r: number, life: number, grain = false): void {
    if (this.bits.length >= Dust.MOST) this.bits.shift();
    this.bits.push({ p: [...p], v: [...v], r, grow: grain ? 0 : 0.5 + this.rng() * 0.7, life: life * (0.7 + 0.6 * this.rng()), age: 0, seed: this.rng(), grain });
  }
  step(dt: number): boolean {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.age += dt;
      if (b.age > b.life) this.bits.splice(i, 1);
      const slow = Math.exp(-dt * (b.grain ? 0.6 : 2.4));
      for (let k = 0; k < 3; k++) {
        b.v[k] *= slow;
        b.p[k] += b.v[k] * dt;
      }
      if (b.grain) b.v[1] -= 9.8 * dt;
      if (b.p[1] < 0.004) [b.p[1], b.v[1]] = [0.004, Math.abs(b.v[1]) * 0.25];
      b.r += b.grow * dt * b.r;
    }
    this.count = this.bits.length;
    this.bits.forEach((b, i) => {
      const k = b.age / b.life;
      this.data.set([b.p[0], b.p[1], b.p[2], b.r, b.grain ? 1 - k ** 4 : Math.min(1, b.age * 9) * (1 - k) ** 1.5, b.seed, b.grain ? 1 : 0, b.age], i * 8);
    });
    return this.count > 0;
  }
}

/** The sun's own view: which way right, up and to the sun, round `about`, `wide` metres to each side. */
export function sunView(sun: Three, about: Three, wide: number): Values & { uSunW: readonly number[] } {
  const l = Math.hypot(sun[0], sun[1], sun[2]);
  const s = sun.map((v) => v / l);
  const flat = Math.hypot(s[0], s[2]);
  const r = [s[2] / flat, 0, -s[0] / flat];
  const u = [s[1] * r[2] - s[2] * r[1], s[2] * r[0] - s[0] * r[2], s[0] * r[1] - s[1] * r[0]];
  const row = (v: readonly number[], k: number) => [v[0] / k, v[1] / k, v[2] / k, -(v[0] * about[0] + v[1] * about[1] + v[2] * about[2]) / k];
  return { uSunW: s, uSunView: [...row(r, wide), ...row(u, wide), ...row(s.map((v) => -v), wide * 3)] };
}

/** Draws them: first as the sun sees them, then the ground, then the bodies, then the dust. */
export class Yard {
  private readonly frame: WebGLFramebuffer | null;
  private readonly shade: WebGLTexture | null;
  private readonly motes: WebGLVertexArrayObject | null;
  private readonly flying: WebGLBuffer | null;
  constructor(private readonly room: Room, private readonly programs: { flat: number; ground: number; solid: number; dust: number }) {
    const { gl, store } = room;
    this.shade = store.texture(SHADE, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, MAP, MAP, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shade, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.flying = store.buffer(gl.ARRAY_BUFFER, Dust.MOST * 32, gl.DYNAMIC_DRAW);
    this.motes = store.array((attribute) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.flying);
      attribute(0, 4, 8, 0, 1);
      attribute(1, 4, 8, 4, 1);
    });
  }

  draw(meshes: readonly Mesh[], values: Values, dust: Dust): void {
    const { gl, bind } = this.room;
    const { canvas } = gl;
    const all = () => {
      for (const m of meshes) {
        if (!m.count) continue;
        gl.bindVertexArray(m.array);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    };
    gl.activeTexture(gl.TEXTURE0 + SHADE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, MAP, MAP);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    bind(this.programs.flat, values);
    all();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, this.shade);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    const lit: Values = { ...values, uShade: SHADE };
    bind(this.programs.ground, lit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    bind(this.programs.solid, lit);
    all();
    if (dust.count) {
      gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.flying);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dust.data, 0, dust.count * 8);
      bind(this.programs.dust, lit);
      gl.bindVertexArray(this.motes);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, dust.count);
      gl.bindVertexArray(null);
      gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST);
  }
  end(): void {
    this.room.gl.deleteFramebuffer(this.frame);
  }
}
