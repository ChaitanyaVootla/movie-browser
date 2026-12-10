/**
 * WebGL2 for the Goblet: one program, one full-canvas triangle, two small
 * baked cup maps, a dozen uniforms per frame. The canvas is a box round the
 * cup and the tallest flame; the page places it with a CSS transform.
 */

import type { CupMaps } from "./cup";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders";

export interface GobletFrame {
  width: number;
  height: number;
  /** Flame base (the lip's centre), device px from the top-left. */
  baseX: number;
  baseY: number;
  flameH: number;
  flameW: number;
  lean: number;
  time: number;
  agit: number;
  red: number;
  light: number;
  /** The cup map's rect, device px. */
  cup: { x: number; y: number; w: number; h: number };
  footX: number;
  footY: number;
  cupH: number;
  detail: boolean;
}

export interface GobletRenderer {
  /** Uploads the cup's maps (on start and when the cup's size changes). */
  setCup(maps: CupMaps): void;
  draw(frame: GobletFrame): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[goblet-fire] shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function upload(gl: WebGL2RenderingContext, unit: number, w: number, h: number, data: Uint8Array): WebGLTexture | null {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function createGobletRenderer(canvas: HTMLCanvasElement): GobletRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[goblet-fire] link:", gl.getProgramInfoLog(program));
    return null;
  }
  const vao = gl.createVertexArray();
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = {
    res: u("uRes"),
    base: u("uBase"),
    fh: u("uFH"),
    fw: u("uFW"),
    lean: u("uLean"),
    time: u("uTime"),
    agit: u("uAgit"),
    red: u("uRed"),
    light: u("uLight"),
    cup: u("uCup"),
    foot: u("uFoot"),
    cupH: u("uCupH"),
    oct: u("uOct"),
    alb: u("uAlb"),
    nrm: u("uNrm"),
  };
  gl.useProgram(program);
  gl.uniform1i(loc.alb, 0);
  gl.uniform1i(loc.nrm, 1);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  let textures: (WebGLTexture | null)[] = [];

  return {
    setCup(maps: CupMaps) {
      textures.forEach((t) => gl.deleteTexture(t));
      textures = [upload(gl, 0, maps.w, maps.h, maps.albedo), upload(gl, 1, maps.w, maps.h, maps.normal)];
    },
    draw(f: GobletFrame) {
      gl.viewport(0, 0, f.width, f.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (textures.length < 2) return;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[1]);
      gl.uniform2f(loc.res, f.width, f.height);
      gl.uniform2f(loc.base, f.baseX, f.baseY);
      gl.uniform1f(loc.fh, f.flameH);
      gl.uniform1f(loc.fw, f.flameW);
      gl.uniform1f(loc.lean, f.lean);
      gl.uniform1f(loc.time, f.time);
      gl.uniform1f(loc.agit, f.agit);
      gl.uniform1f(loc.red, f.red);
      gl.uniform1f(loc.light, f.light);
      gl.uniform4f(loc.cup, f.cup.x, f.cup.y, f.cup.w, f.cup.h);
      gl.uniform2f(loc.foot, f.footX, f.footY);
      gl.uniform1f(loc.cupH, f.cupH);
      gl.uniform1f(loc.oct, f.detail ? 1 : 0);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      textures = [];
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteVertexArray(vao);
    },
  };
}
