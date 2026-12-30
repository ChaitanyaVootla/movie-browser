/** Draws the coast: all columns in one instanced call, nearest first, then the letters on them, then what flies. */
import { MOST_SIDES } from "./cells";
import type { Field } from "./field";
import { lightAt, solidAt, spotAt, LAMP, type Shore } from "./layout";
import type { Cut } from "./letters";
import { hash, TILE } from "./noise";
import { MOST_BITS, type Bit } from "./spray";
import { FORM, PER_ROW, RINGS, SIDES, STONE_FRAG, STONE_VERT, SUBS } from "./stone.glsl";
import { BIT_FRAG, BIT_VERT, LETTER_FRAG, LETTER_VERT } from "./things.glsl";

export const PROGRAMS = [
  [STONE_VERT, STONE_FRAG],
  [LETTER_VERT, LETTER_FRAG],
  [BIT_VERT, BIT_FRAG],
] as const;

const MASK_W = 256;
const MASK_H = 128;

export interface Moment {
  field: Field;
  time: number;
  /** How far each letter is lifted and turned: two numbers a part. */
  rides: Float32Array;
  bits: readonly Bit[];
  hand: { x: number; z: number; much: number; wide: number };
}
export interface Renderer {
  place: (shore: Shore, field: Field, scale: number) => void;
  draw: (m: Moment) => void;
  dispose: () => void;
}

/** Corners of all rings of one prism, side by side. */
function prism(): Uint16Array {
  const row = SIDES * SUBS;
  const out: number[] = [];
  for (let r = 0; r < RINGS - 1; r++)
    for (let s = 0; s < SIDES; s++)
      for (let k = 0; k < SUBS - 1; k++) {
        const a = r * row + s * SUBS + k;
        out.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
  return new Uint16Array(out);
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], tile: Uint8Array, cut: Cut, logo: HTMLImageElement): Renderer {
  const [stone, letters, things] = programs;
  const found = programs.map(() => new Map<string, WebGLUniformLocation | null>());
  const set = (i: number, name: string, a: number, b: number, c: number, d: number) => {
    if (!found[i].has(name)) found[i].set(name, gl.getUniformLocation(programs[i], name));
    gl.uniform4f(found[i].get(name) ?? null, a, b, c, d);
  };
  const texture = (unit: number, wrap: number, min: number, mag: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  };
  const textures = [
    texture(0, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST),
    texture(1, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST),
    texture(2, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR),
    texture(3, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR),
    texture(4, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR),
    texture(5, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR),
  ];
  gl.activeTexture(gl.TEXTURE2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.activeTexture(gl.TEXTURE4);
  const small = document.createElement("canvas");
  [small.width, small.height] = [512, Math.max(1, Math.round((512 * logo.naturalHeight) / logo.naturalWidth))];
  small.getContext("2d", { willReadFrequently: true })?.drawImage(logo, 0, 0, small.width, small.height);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE5);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cut.sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const units: [string, number][] = [["uForm", 0], ["uNow", 1], ["uStone", 2], ["uMask", 3], ["uLogo", 4], ["uSheet", 5]];
  for (const p of [stone, letters, things]) {
    gl.useProgram(p);
    for (const [name, unit] of units) {
      const at = gl.getUniformLocation(p, name);
      if (at) gl.uniform1i(at, unit);
    }
  }

  const stoneArray = gl.createVertexArray();
  gl.bindVertexArray(stoneArray);
  const index = gl.createBuffer();
  const mesh = prism();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  const instanced = (vectors: number, bytes: number) => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
    for (let i = 0; i < vectors; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vectors * 16, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    return { array, buffer };
  };
  const parts = instanced(3, cut.parts.length * 48);
  const flying = instanced(3, MOST_BITS * 48);
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);
  const partData = new Float32Array(cut.parts.length * 12);
  const bitData = new Float32Array(MOST_BITS * 12);

  let shore: Shore | null = null;
  let scale = 1;
  let state = new Float32Array(0);
  let rows = 0;

  return {
    place(s, field, k) {
      shore = s;
      scale = k;
      rows = Math.max(1, Math.ceil(field.n / PER_ROW));
      const form = new Float32Array(PER_ROW * FORM * rows * 4);
      field.cells.forEach((c, i) => {
        const o = ((Math.floor(i / PER_ROW) * PER_ROW + (i % PER_ROW)) * FORM) * 4;
        const n = c.corners.length;
        for (let j = 0; j < n; j++) {
          const [a, b] = [c.corners[j], c.corners[(j + 1) % n]];
          form.set([a[0], a[1], c.beside[j], Math.hypot(b[0] - a[0], b[1] - a[1])], o + j * 4);
        }
        const [p, q, r] = [hash(i, 11, 3), hash(i, 12, 3), hash(i, 13, 3)];
        form.set([c.x, c.z, hash(i, 14, 3), n], o + MOST_SIDES * 4);
        const flat = field.give[i] < 0.5 ? 0.25 : 1;
        // Tilt, standing water, lichen.
        form.set([(p - 0.5) * 0.09 * flat, (q - 0.5) * 0.09 * flat, r < 0.24 ? -1 : 0.22 + r * 0.55, hash(i, 15, 3) > 0.8 ? hash(i, 16, 3) : 0], o + MOST_SIDES * 4 + 4);
      });
      state = new Float32Array(PER_ROW * 2 * rows * 4);
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PER_ROW * FORM, rows, 0, gl.RGBA, gl.FLOAT, form);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PER_ROW * 2, rows, 0, gl.RGBA, gl.FLOAT, state);
      const mask = new Uint8Array(MASK_W * MASK_H * 4);
      for (let y = 0; y < MASK_H; y++)
        for (let x = 0; x < MASK_W; x++) {
          const [px, py] = [s.area.left + ((x + 0.5) / MASK_W) * s.area.width, s.area.top + ((y + 0.5) / MASK_H) * s.area.height];
          mask.set([lightAt(s, px, py) * 255, solidAt(s, px, py) * 255, 0, 255], (y * MASK_W + x) * 4);
        }
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MASK_W, MASK_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      const u = s.logo.width / 500;
      const from = s.logo.left - s.cam.cx;
      cut.parts.forEach((p, i) => partData.set([from + p.left * u, p.low * u, from + p.right * u, p.high * u, ...p.at, 0, 0, p.stands ? 1 : 0, 0], i * 12));
      // The still's own blue light, somewhere over the columns before him.
      const at = { x: s.photo.left + LAMP.x * s.photo.width, y: s.photo.top + LAMP.y * s.photo.height };
      const spot = spotAt(s.cam, at.x, Math.max(at.y + 60, s.cam.horizon + 60), 0) ?? { x: 0, z: 0 };
      const { area, cam, logo: l } = s;
      programs.forEach((p, i) => {
        gl.useProgram(p);
        set(i, "uCam", cam.cx - area.left, cam.horizon - area.top, cam.height, cam.focal);
      });
      gl.useProgram(stone);
      set(0, "uLamp", at.x - cam.cx, Math.max(20, cam.height - (at.y - cam.horizon)), Math.min(40, spot.z), s.kind === "phone" ? 0 : 1);
      set(0, "uTitle", l.left - cam.cx, l.width, l.height, (s.foot - l.top) / l.height);
    },
    draw(m) {
      const s = shore;
      if (!s) return;
      const { field: f } = m;
      f.shine();
      for (let i = 0; i < f.n; i++) {
        const o = i * 8;
        state[o] = f.rest[i] + f.y[i];
        state[o + 1] = f.lit[i];
        state[o + 2] = f.slosh[i];
        state[o + 3] = f.flow[i];
        state[o + 4] = f.head[i];
        state[o + 5] = f.tail[i];
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PER_ROW * 2, rows, gl.RGBA, gl.FLOAT, state);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      const { area } = s;
      const time = m.time % 600;
      programs.forEach((p, i) => {
        gl.useProgram(p);
        set(i, "uView", area.width, area.height, time, 1 / scale);
      });
      gl.useProgram(stone);
      set(0, "uHand", m.hand.x, m.hand.z, m.hand.much, m.hand.wide);
      gl.bindVertexArray(stoneArray);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.length, gl.UNSIGNED_SHORT, 0, f.n);

      gl.useProgram(letters);
      gl.depthMask(false);
      for (let i = 0; i < cut.parts.length; i++) {
        partData[i * 12 + 8] = m.rides[i * 2];
        partData[i * 12 + 9] = m.rides[i * 2 + 1];
      }
      gl.bindVertexArray(parts.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, parts.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, partData);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cut.parts.length);

      let n = 0;
      for (const b of m.bits) {
        if (b.life < 0 || n >= MOST_BITS) continue;
        const o = n++ * 12;
        bitData[o] = b.x;
        bitData[o + 1] = b.h;
        bitData[o + 2] = b.z;
        bitData[o + 3] = b.r;
        bitData[o + 4] = b.kind;
        bitData[o + 5] = b.much;
        bitData[o + 6] = b.seed;
        bitData[o + 7] = b.life / b.lasts;
        bitData[o + 8] = b.vx;
        bitData[o + 9] = b.vh;
      }
      if (!n) return;
      gl.useProgram(things);
      gl.bindVertexArray(flying.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, flying.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bitData, 0, n * 12);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      [stoneArray, parts.array, flying.array].forEach((a) => gl.deleteVertexArray(a));
      [index, parts.buffer, flying.buffer].forEach((b) => gl.deleteBuffer(b));
    },
  };
}
