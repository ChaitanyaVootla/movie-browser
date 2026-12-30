/** Everything on the graphics card: textures, uniforms, two draws a frame (the surface, the loose bits). */
import type { Rect } from "../geometry";
import type { Cut } from "./bake";
import { TILE } from "./bake";
import { FADE_S, KINDS, MOST_BITS, type Bit } from "./bits";
import type { Field } from "./field";
import type { Light, SurfaceScene } from "./measure";

export type UniformType = "float" | "vec2" | "vec3" | "vec4" | `${"float" | "vec2" | "vec3" | "vec4"}[${number}]`;
export type UniformValues = Readonly<Record<string, number | readonly number[]>>;

export interface Frame {
  time: number;
  field: Field;
  bits: readonly Bit[];
  /** x, y, speed 0..1, stroking. */
  hand: readonly [number, number, number, number];
  values: UniformValues;
}

export interface Pictures {
  cut: Cut;
  relief: Uint8Array<ArrayBuffer>;
  still: ImageBitmap;
  logo: ImageBitmap;
  light: Light;
}

export interface Renderer {
  pictures(p: Pictures): void;
  scene(s: SurfaceScene, area: Rect, sun: readonly [number, number, number], light: Light, room: { data: Float32Array<ArrayBuffer>; w: number; h: number }): void;
  /** `ratio`: device px per css px that the canvas was sized with. */
  draw(f: Frame, ratio: number): void;
  dispose(): void;
}

const UNITS = { uCut: 0, uRoom: 1, uRelief: 2, uStill: 3, uField: 4, uLogo: 5 } as const;
const STRIDE = 11;

export function createRenderer(gl: WebGL2RenderingContext, surface: WebGLProgram, bits: WebGLProgram, own: Readonly<Record<string, UniformType>>): Renderer {
  const textures = Object.values(UNITS).map((unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    return t;
  });
  const pick = (unit: number, least: number, wrap: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, least);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  };
  const uniforms = (program: WebGLProgram) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name) ?? null;
    };
  };
  const [ofSurface, ofBits] = [uniforms(surface), uniforms(bits)];
  for (const [program, at] of [[surface, ofSurface], [bits, ofBits]] as const) {
    gl.useProgram(program);
    for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(at(name), unit);
  }
  gl.useProgram(surface);
  gl.uniform1i(ofSurface("uZero"), 0);

  const set = (name: string, type: UniformType, value: number | readonly number[]) => {
    const list = typeof value === "number" ? [value] : value;
    const kind = type.split("[")[0];
    const where = ofSurface(name);
    if (kind === "float") gl.uniform1fv(where, list);
    else if (kind === "vec2") gl.uniform2fv(where, list);
    else if (kind === "vec3") gl.uniform3fv(where, list);
    else gl.uniform4fv(where, list);
  };

  const plain = gl.createVertexArray();
  const pool = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const data = new Float32Array(MOST_BITS * STRIDE);
  gl.bindVertexArray(pool);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [4, 4, 3].forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let view: Rect = { left: 0, top: 0, width: 1, height: 1 };
  let fieldOf: Field | null = null;

  const fill = (list: readonly Bit[]): number => {
    let n = 0;
    // Clouds lie behind what falls out of them.
    for (const back of [true, false]) {
      for (const b of list) {
        if ((b.kind === "puff") !== back || n >= MOST_BITS) continue;
        const left = Math.min(1, (b.life - b.age) / FADE_S);
        const puff = b.kind === "puff";
        const speed = Math.hypot(b.vx, b.vy);
        const drop = b.kind === "drop";
        data.set([
          b.x, b.y, puff ? b.r * (0.55 + 0.75 * Math.sqrt(b.age / b.life)) : b.r, drop ? Math.atan2(b.vy, b.vx) : b.turn,
          ...b.color, puff ? Math.min(1, b.age / 0.18) * (1 - b.age / b.life) ** 1.4 : b.kind === "spark" ? 1 - b.age / b.life : left,
          KINDS.indexOf(b.kind), b.seed, drop ? 1 + Math.min(1.1, speed / 700) : b.kind === "crumb" ? 0.6 + 0.4 * ((b.seed * 7) % 1) : 1,
        ], n * STRIDE);
        n++;
      }
    }
    return n;
  };

  return {
    pictures: (p) => {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      pick(UNITS.uCut, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, p.cut.w, p.cut.h, 0, gl.RED, gl.FLOAT, p.cut.data);
      pick(UNITS.uRelief, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [unit, image] of [[UNITS.uStill, p.still], [UNITS.uLogo, p.logo]] as const) {
        pick(unit, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.useProgram(surface);
      gl.uniform3f(ofSurface("uCutAt"), p.cut.pad, 1 + 2 * p.cut.pad, (p.cut.h / p.cut.w) * (1 + 2 * p.cut.pad));
    },
    scene: (s, area, sun, light, room) => {
      view = area;
      pick(UNITS.uRoom, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      for (const [program, at] of [[surface, ofSurface], [bits, ofBits]] as const) {
        gl.useProgram(program);
        gl.uniform2f(at("uSize"), s.width, s.height);
        gl.uniform3fv(at("uSun"), sun);
        gl.uniform3fv(at("uLight"), light.color);
        gl.uniform1f(at("uPhone"), s.phone ? 1 : 0);
      }
      gl.useProgram(surface);
      gl.uniform4f(ofSurface("uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
      gl.uniform4f(ofSurface("uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
    },
    draw: (f, ratio) => {
      const { width, height } = gl.canvas;
      const { field } = f;
      gl.activeTexture(gl.TEXTURE0 + UNITS.uField);
      if (fieldOf !== field) {
        fieldOf = field;
        pick(UNITS.uField, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, field.cols, field.rows, 0, gl.RGBA, gl.FLOAT, field.data);
      } else if (field.dirty) {
        const { from, to } = field.dirty;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, field.cols, to - from + 1, gl.RGBA, gl.FLOAT, field.data, from * field.cols * 4);
      }
      field.dirty = null;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [program, at] of [[bits, ofBits], [surface, ofSurface]] as const) {
        gl.useProgram(program);
        gl.uniform4f(at("uView"), view.left, view.top, ratio, height);
        gl.uniform1f(at("uTime"), f.time);
      }
      const u = field.used;
      const c = field.cell;
      gl.uniform2f(ofSurface("uFieldAt"), c, u ? 1 : 0);
      // Two cells more: the smooth reading reaches that far.
      if (u) gl.uniform4f(ofSurface("uMarks"), (u.x0 - 2) * c, (u.y0 - 2) * c, (u.x1 + 3) * c, (u.y1 + 3) * c);
      gl.uniform4fv(ofSurface("uHand"), f.hand);
      for (const [name, type] of Object.entries(own)) if (name in f.values) set(name, type, f.values[name]);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const n = fill(f.bits);
      if (!n) return;
      gl.useProgram(bits);
      gl.uniform2f(ofBits("uCanvas"), width, height);
      gl.bindVertexArray(pool);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * STRIDE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    dispose: () => {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(plain);
      gl.deleteVertexArray(pool);
    },
  };
}
