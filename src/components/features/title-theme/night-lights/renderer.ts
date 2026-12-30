/** WebGL2 for the lake: the slopes of the water first, then the water, what it mirrors, the dishes, their flames, smoke and drops. */
import { type Rect } from "../kit";
import { FULL_VERT, MOST_ROWS } from "./common.glsl";
import type { Shapes } from "./bake";
import { dishTriangles, KINDS, VERTICES } from "./dish";
import { DOT_FLOATS, LAMP_FLOATS, MOST_DOTS, MOST_DRAWN, writeDots, writeLamps } from "./ink";
import { DISH_FRAG, DISH_VERT, DOT_FRAG, DOT_VERT, FLAME_FRAG, FLAME_VERT, SMOKE_FRAG, SMOKE_VERT } from "./lamp.glsl";
import type { Lake } from "./lake";
import { roughness, type Play } from "./play";
import { TILE } from "./ripples";
import { MOST_PUFFS, MOST_SMOKES, writeSmoke } from "./smoke";
import { GLINT_FRAG, GLINT_VERT, SLOPE_FRAG, WATER_FRAG } from "./water.glsl";
import { MOST_RINGS } from "./waves";

export const PROGRAMS = [
  [FULL_VERT, SLOPE_FRAG],
  [FULL_VERT, WATER_FRAG],
  [GLINT_VERT, GLINT_FRAG],
  [DISH_VERT, DISH_FRAG],
  [FLAME_VERT, FLAME_FRAG],
  [DOT_VERT, DOT_FRAG],
  [SMOKE_VERT, SMOKE_FRAG],
] as const;
const [SLOPE, WATER, GLINT, DISH, FLAME, DOT, SMOKE] = [0, 1, 2, 3, 4, 5, 6];
const UNIT = { uSlope: 0, uRipple: 1, uPhoto: 2, uShape: 3 } as const;
/** The page's own ground, `--hero-base` of this title. */
export type Base = readonly [number, number, number];

export interface Renderer {
  place: (lake: Lake, dpr: number, base: Base) => void;
  photo: (image: HTMLImageElement) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: WebGLProgram[], shapes: Shapes): Renderer {
  const where = programs.map(() => new Map<string, WebGLUniformLocation | null>());
  let now = -1;
  const select = (i: number) => {
    if (now !== i) gl.useProgram(programs[i]);
    now = i;
  };
  const loc = (name: string) => {
    const known = where[now].get(name);
    if (known !== undefined) return known;
    const l = gl.getUniformLocation(programs[now], name);
    where[now].set(name, l);
    return l;
  };
  const set = (name: string, ...v: number[]) => {
    const l = loc(name);
    if (!l) return;
    if (v.length === 1) gl.uniform1f(l, v[0]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };

  const textures: WebGLTexture[] = [];
  const texture = (unit: number, wrap: number, min: number, mag: number = gl.LINEAR) => {
    const t = gl.createTexture();
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  };
  const slope = texture(UNIT.uSlope, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_NEAREST);
  const slopeBox = gl.createFramebuffer();
  texture(UNIT.uRipple, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, shapes.ripples);
  gl.generateMipmap(gl.TEXTURE_2D);
  texture(UNIT.uPhoto, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.generateMipmap(gl.TEXTURE_2D);
  let hasPhoto = 0;
  texture(UNIT.uShape, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, VERTICES, KINDS * 2, 0, gl.RGBA, gl.FLOAT, shapes.dishes);

  const buffers: WebGLBuffer[] = [];
  const buffer = (target: number, data: AllowSharedBufferSource | number, usage: number) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    return b;
  };
  const arrays: WebGLVertexArrayObject[] = [];
  const array = () => {
    const a = gl.createVertexArray();
    arrays.push(a);
    gl.bindVertexArray(a);
    return a;
  };
  const attribute = (i: number, size: number, stride: number, offset: number, each: number) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(i, each);
  };
  const ids = buffer(gl.ARRAY_BUFFER, Float32Array.from({ length: VERTICES }, (_, i) => i), gl.STATIC_DRAW);
  const lampBuffer = buffer(gl.ARRAY_BUFFER, MOST_DRAWN * LAMP_FLOATS * 4, gl.DYNAMIC_DRAW);
  const lampArray = (from: number) => {
    const a = array();
    gl.bindBuffer(gl.ARRAY_BUFFER, ids);
    attribute(0, 1, 1, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, lampBuffer);
    for (let i = 0; i < 4; i++) attribute(i + 1, 4, LAMP_FLOATS, from * LAMP_FLOATS + i * 4, 1);
    return a;
  };
  const lampsAt = lampArray(0);
  const fine = dishTriangles(1);
  const coarse = dishTriangles(10);
  buffer(gl.ELEMENT_ARRAY_BUFFER, fine, gl.STATIC_DRAW);
  // The near ones start further on in the same buffer.
  const nearAt = lampArray(0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[buffers.length - 1]);
  gl.bindVertexArray(lampsAt);
  buffer(gl.ELEMENT_ARRAY_BUFFER, coarse, gl.STATIC_DRAW);
  let nearFrom = 0;
  const dotsAt = array();
  gl.bindBuffer(gl.ARRAY_BUFFER, ids);
  attribute(0, 1, 1, 0, 0);
  const dotBuffer = buffer(gl.ARRAY_BUFFER, MOST_DOTS * DOT_FLOATS * 4, gl.DYNAMIC_DRAW);
  attribute(1, 4, DOT_FLOATS, 0, 1);
  attribute(2, 4, DOT_FLOATS, 4, 1);
  const smokeAt = array();
  const MOST_SMOKE_VERTICES = MOST_SMOKES * (MOST_PUFFS * 2 + 2);
  const smokeBuffer = buffer(gl.ARRAY_BUFFER, MOST_SMOKE_VERTICES * 16, gl.DYNAMIC_DRAW);
  attribute(0, 4, 4, 0, 0);
  const bare = array();

  programs.forEach((_, i) => {
    select(i);
    for (const [name, unit] of Object.entries(UNIT)) {
      const l = loc(name);
      if (l) gl.uniform1i(l, unit);
    }
  });

  const lampData = new Float32Array(MOST_DRAWN * LAMP_FLOATS);
  const dotData = new Float32Array(MOST_DOTS * DOT_FLOATS);
  const smokeData = new Float32Array(MOST_SMOKE_VERTICES * 4);
  const ringData = new Float32Array(MOST_RINGS * 4);
  let lake: Lake | null = null;
  let size = "";
  let top = 0;

  const upload = (b: WebGLBuffer, data: Float32Array, floats: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
  };
  const flipped = (on: boolean, count: number, small: number) => {
    set("uFlip", on ? 1 : 0);
    if (small) {
      gl.bindVertexArray(lampsAt);
      gl.drawElementsInstanced(gl.TRIANGLES, coarse.length, gl.UNSIGNED_SHORT, 0, small);
    }
    if (count > small) {
      gl.bindVertexArray(nearAt);
      if (nearFrom !== small) {
        nearFrom = small;
        gl.bindBuffer(gl.ARRAY_BUFFER, lampBuffer);
        for (let i = 0; i < 4; i++) attribute(i + 1, 4, LAMP_FLOATS, small * LAMP_FLOATS + i * 4, 1);
      }
      gl.drawElementsInstanced(gl.TRIANGLES, fine.length, gl.UNSIGNED_SHORT, 0, count - small);
    }
  };

  return {
    place(l, dpr, base) {
      lake = l;
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      top = Math.max(0, Math.floor(h - (l.horizon - 2) * dpr));
      if (size !== `${w}x${h}`) {
        size = `${w}x${h}`;
        gl.activeTexture(gl.TEXTURE0 + UNIT.uSlope);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, slopeBox);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, slope, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      const rows = new Float32Array(MOST_ROWS * 4).fill(-9999);
      const middle = (r: Rect) => [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2];
      for (let i = 0; i < MOST_ROWS; i++) rows.set(l.rows[i] ? middle(l.rows[i]) : [-9999, -9999, 0, 0], i * 4);
      programs.forEach((_, i) => {
        select(i);
        set("uLake", l.cx, l.horizon, l.depth, l.focal);
        set("uView", l.width, l.height, dpr, l.unit);
        set("uBoats", ...middle(l.boats));
        set("uFoot", l.foot, l.soft, l.phone ? 12 : 20, l.phone ? 1 : 0);
        const at = loc("uRows[0]");
        if (at) gl.uniform4fv(at, rows);
        set("uPic", l.photo.left, l.photo.top, l.photo.width, l.photo.height);
        set("uFade", ...l.fade, 0);
        set("uBase", ...base);
        set("uHasPhoto", hasPhoto);
      });
    },
    photo(image) {
      gl.activeTexture(gl.TEXTURE0 + UNIT.uPhoto);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      hasPhoto = 1;
      select(WATER);
      set("uHasPhoto", 1);
    },
    draw(p) {
      const l = lake;
      if (!l) return;
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const { count, small } = writeLamps(p, lampData);
      upload(lampBuffer, lampData, count * LAMP_FLOATS);
      const time = p.time;
      const each = (i: number) => {
        select(i);
        set("uTime", time);
        set("uDusk", l.dusk[0], l.dusk[1], p.calm, 0);
      };
      gl.viewport(0, 0, w, h);
      // The water lies in the lower part only.
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, top);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, slopeBox);
      gl.bindVertexArray(bare);
      each(SLOPE);
      const g = p.gust;
      set("uAir", g ? g.x : 0, g ? g.wide * 1.5 : 1, g ? g.strength : 0, roughness(p));
      let n = 0;
      for (const r of p.rings) if (r.age > 0 && n < MOST_RINGS) ringData.set([r.x, r.z, r.age, r.force], n++ * 4);
      const at = loc("uRings[0]");
      if (at) gl.uniform4fv(at, ringData);
      const many = loc("uRingCount");
      if (many) gl.uniform1i(many, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uSlope);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      each(WATER);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      each(DISH);
      // Its depth first: it is half clear, and wax must not show through wax.
      gl.colorMask(false, false, false, false);
      flipped(true, count, small);
      gl.colorMask(true, true, true, true);
      flipped(true, count, small);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      // The eye gets used to many lamps: their haze does not pile up to white.
      const eye = 1 / (1 + 0.13 * Math.max(0, p.lamps.reduce((s, a) => s + (a.flame.lit > 0.1 ? Math.min(1, a.w) : 0), 0) - 6));
      each(GLINT);
      set("uEye", eye);
      gl.bindVertexArray(lampsAt);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
      each(DISH);
      flipped(false, count, small);
      gl.depthMask(false);
      each(FLAME);
      gl.bindVertexArray(lampsAt);
      set("uPart", 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.DEPTH_TEST);
      set("uPart", 1);
      set("uEye", eye);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

      let v = 0;
      const strips: [number, number][] = [];
      for (const s of p.smokes) {
        const used = writeSmoke(s, smokeData, v, 0.72);
        if (used) strips.push([v, used]);
        v += used;
      }
      if (v) {
        each(SMOKE);
        gl.bindVertexArray(smokeAt);
        upload(smokeBuffer, smokeData, v * 4);
        for (const [from, used] of strips) gl.drawArrays(gl.TRIANGLE_STRIP, from, used);
      }
      const dots = writeDots(p, dotData);
      if (dots) {
        each(DOT);
        gl.bindVertexArray(dotsAt);
        upload(dotBuffer, dotData, dots * DOT_FLOATS);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dots);
      }
      gl.depthMask(true);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      gl.deleteFramebuffer(slopeBox);
    },
  };
}
