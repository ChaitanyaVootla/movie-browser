/** Puts the forest on the canvas: trunks, light and shafts once, then every frame the mist, the title, ferns and what flies. */
import { heroOf, readFxQuality } from "../kit/hero-dom";
import { bakeRoom, TILE } from "../kit/surface/bake";
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import { BIT_FRAG, BIT_VERT, FROND, FROND_FRAG, FROND_VERT, STREAK_FRAG, STREAK_VERT } from "./growth.glsl";
import { MOST_TRUNKS, type WoodScene } from "./layout";
import { AIR_FRAG, FORM_FRAG, LIGHT_FRAG, PRESENT_FRAG } from "./trees.glsl";
import { along, HAZE_H, HAZE_W, type Wood } from "./wood";

const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

export const PROGRAMS = [
  [SCREEN_VERT, FORM_FRAG], [SCREEN_VERT, AIR_FRAG], [SCREEN_VERT, LIGHT_FRAG], [SCREEN_VERT, PRESENT_FRAG], [FROND_VERT, FROND_FRAG], [BIT_VERT, BIT_FRAG], [STREAK_VERT, STREAK_FRAG],
] as const;

const UNITS = { uRelief: 0, uRoom: 1, uLogo: 2, uStill: 3, uForm: 4, uAir: 5, uLit: 6, uHaze: 7 };
const MOST_PIXELS = 2_000_000;
const MOST_FRONDS = 260;
const MOST_BITS = 440;
/** Points of the streak. */
const WAY = 64;

export function woodView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<WoodScene, Wood> {
  const [form, air, light, present, frond, bit, streak] = programs;
  const g = glTools(gl);
  const able = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  g.samplers(programs, UNITS);
  const plain = g.array();
  const pool = (most: number, parts: readonly number[], each: number) => {
    const floats = parts.reduce((a, b) => a + b, 0);
    const array = g.array();
    const data = new Float32Array(most * floats);
    const at = g.buffer(gl.ARRAY_BUFFER, data.byteLength, true);
    parts.reduce((from, n, i) => (g.attribute(i, n, floats * 4, from * 4, each), from + n), 0);
    return { array, at, data };
  };
  const send = (p: { at: WebGLBuffer | null; data: Float32Array }, floats: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, p.at);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.data, 0, floats);
  };
  const fronds = pool(MOST_FRONDS, [4, 4, 4], FROND.parts);
  const bits = pool(MOST_BITS, [4, 4], 1);
  const way = pool((WAY + 1) * 2, [4, 2], 0);
  gl.bindVertexArray(null);
  const frames = { form: gl.createFramebuffer(), air: gl.createFramebuffer(), lit: gl.createFramebuffer() };
  let scene: WoodScene | null = null;
  let px = 1;

  const paint = (program: WebGLProgram, frame: WebGLFramebuffer | null, unit: number, w: number, h: number) => {
    const t = g.texture(unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    gl.bindVertexArray(plain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  const common = (s: WoodScene) => {
    const trunk = new Float32Array(MOST_TRUNKS * 4);
    const stand = new Float32Array(MOST_TRUNKS * 4);
    s.trunks.forEach((t, i) => {
      trunk.set([t.x, t.r, t.d, t.seed], i * 4);
      stand.set([t.foot, t.lean, 0, 0], i * 4);
    });
    for (const p of programs) {
      gl.useProgram(p);
      gl.uniform4f(g.at(p, "uArea"), s.area.left, s.area.top, s.area.width, s.area.height);
      gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
      gl.uniform4f(g.at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
      gl.uniform4f(g.at(p, "uLand"), s.join, s.end, s.eye, s.k);
      gl.uniform4f(g.at(p, "uSun"), s.sun.x, s.sun.y, 0, 0);
      gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
      gl.uniform1f(g.at(p, "uPx"), px);
      gl.uniform1f(g.at(p, "uPhone"), s.phone ? 1 : 0);
      gl.uniform1i(g.at(p, "uZero"), 0);
      gl.uniform4fv(g.at(p, "uTrunk[0]"), trunk);
      gl.uniform4fv(g.at(p, "uStand[0]"), stand);
      gl.uniform1i(g.at(p, "uTrunks"), s.trunks.length);
    }
  };
  /** The strip along its way, from tail to head. */
  const trail = (wood: Wood, s: WoodScene) => {
    const { pass } = wood;
    if (!pass || pass.head - pass.tail < 0.002) return false;
    for (let i = 0; i <= WAY; i++) {
      const q = i / WAY;
      const t = pass.tail + (pass.head - pass.tail) * q;
      const [x, y, d] = along(pass.way, t);
      const [ax, ay] = along(pass.way, t + 0.004);
      const [bx, by] = along(pass.way, t - 0.004);
      const long = Math.hypot(ax - bx, ay - by) || 1;
      const wide = ((120 / d) * (0.2 + 0.8 * q) * Math.sqrt(Math.min(1, (1.004 - q) * 14)) + 4) * s.k;
      const [nx, ny] = [(-(ay - by) / long) * wide, ((ax - bx) / long) * wide];
      const much = q ** 1.3 * pass.much * 2.1;
      way.data.set([x, y, d, much, -nx, -ny, x, y, d, much, nx, ny], i * 12);
    }
    send(way, (WAY + 1) * 12);
    return true;
  };

  return {
    pictures({ still, logo, relief }) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      g.texture(UNITS.uRelief, { mips: true, repeat: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      // As it is, not turned to linear: the shader does that itself.
      g.texture(UNITS.uStill, { mips: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, still);
      gl.generateMipmap(gl.TEXTURE_2D);
      g.picture(UNITS.uLogo, logo);
    },
    scene(s, ratio, wood) {
      if (!able) return;
      scene = s;
      const { area } = s;
      const slow = readFxQuality(heroOf(canvas)?.article ?? null) >= 2;
      px = Math.min(slow ? 1 : 2, Math.max(ratio, 2), Math.sqrt(MOST_PIXELS / (area.width * area.height)));
      const [w, h] = [Math.round(area.width * px), Math.round(area.height * px)];
      [canvas.width, canvas.height] = [w, h];
      Object.assign(canvas.style, { width: `${area.width}px`, height: `${area.height}px`, marginTop: `${area.top}px` });
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      common(s);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      paint(form, frames.form, UNITS.uForm, w, h);
      paint(air, frames.air, UNITS.uAir, Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
      paint(light, frames.lit, UNITS.uLit, w, h);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      wood.hazeNew = true;
    },
    draw(wood) {
      const s = scene;
      if (!s) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (wood.hazeNew) {
        wood.hazeNew = false;
        g.texture(UNITS.uHaze);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, HAZE_W, HAZE_H, 0, gl.RED, gl.FLOAT, wood.haze);
      }
      const { pass } = wood;
      const head = pass ? along(pass.way, pass.head) : null;
      for (const p of [present, frond, bit]) {
        gl.useProgram(p);
        gl.uniform4f(g.at(p, "uSun"), s.sun.x, s.sun.y, wood.sun, wood.air);
        gl.uniform4f(g.at(p, "uHead"), head?.[0] ?? 0, head?.[1] ?? 0, head?.[2] ?? 1, pass && pass.head < 1 ? pass.much : (pass?.much ?? 0) * 0.4);
      }
      gl.useProgram(present);
      gl.uniform1f(g.at(present, "uShake"), wood.shake);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (trail(wood, s)) {
        gl.useProgram(streak);
        gl.bindVertexArray(way.array);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (WAY + 1) * 2);
      }
      const n = Math.min(MOST_FRONDS, wood.fronds.length);
      for (let i = 0; i < n; i++) {
        const f = wood.fronds[i];
        fronds.data.set([f.x, f.y, f.long, f.yaw, f.lean, f.curl, f.coil, f.bend, f.back, f.seed, f.kind, 0], i * 12);
      }
      send(fronds, n * 12);
      gl.useProgram(frond);
      gl.bindVertexArray(fronds.array);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, FROND.points, n * FROND.parts);
      const many = Math.min(MOST_BITS, wood.bits.length);
      for (let i = 0; i < many; i++) {
        const b = wood.bits[i];
        bits.data.set([b.x, b.y, b.size, b.turn, b.kind, b.seed, b.life, 0], i * 8);
      }
      send(bits, many * 8);
      gl.useProgram(bit);
      gl.bindVertexArray(bits.array);
      if (many) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many);
      gl.bindVertexArray(null);
    },
    dispose() {
      Object.values(frames).forEach((f) => gl.deleteFramebuffer(f));
      canvas.style.marginTop = "";
      g.dispose();
    },
  };
}
