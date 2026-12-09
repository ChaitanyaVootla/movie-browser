/**
 * WebGL2 for the Tesseract: one program, one full-canvas triangle, one 32³
 * noise volume, a handful of uniforms per frame. The canvas is small (a box
 * round the cube, its glow and its arcs) and the page moves it with a CSS
 * transform, so the whole frame is a single cheap draw call.
 */

import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders";
import { buildNoiseVolume, NOISE_SIZE } from "./noise";

export const MAX_ARCS = 4;

export interface ArcFrame {
  /** Start and end, device px from the canvas's bottom-left (GL). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 0..1: how far the arc has grown from its start. */
  grow: number;
  /** 0..1: its brightness now. */
  fade: number;
  seed: number;
  strength: number;
}

export interface CubeFrame {
  /** Canvas size, device px. */
  width: number;
  height: number;
  dpr: number;
  /** The cube's centre, device px from the canvas's bottom-left (GL). */
  cx: number;
  cy: number;
  /** Device px per half-edge. */
  px: number;
  /** Object-to-view rotation, row-major. */
  rot: readonly number[];
  glow: number;
  surge: number;
  phase: number;
  time: number;
  energy: number;
  /** Volume samples per pixel. */
  steps: number;
  arcs: readonly ArcFrame[];
}

export interface CubeRenderer {
  draw(frame: CubeFrame): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[tesseract] shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createCubeRenderer(canvas: HTMLCanvasElement, seed: number): CubeRenderer | null {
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
    if (process.env.NODE_ENV !== "production") console.warn("[tesseract] link:", gl.getProgramInfoLog(program));
    return null;
  }
  const vao = gl.createVertexArray();
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = {
    c: u("uC"),
    px: u("uPx"),
    dpr: u("uDpr"),
    rot: u("uRot"),
    glow: u("uGlow"),
    surge: u("uSurge"),
    phase: u("uPhase"),
    time: u("uTime"),
    energy: u("uEnergy"),
    steps: u("uSteps"),
    noise: u("uNoise"),
    arcA: u("uArcA"),
    arcB: u("uArcB"),
  };

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildNoiseVolume(seed));
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);

  gl.useProgram(program);
  gl.uniform1i(loc.noise, 0);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  const rot = new Float32Array(9);
  const arcA = new Float32Array(MAX_ARCS * 4);
  const arcB = new Float32Array(MAX_ARCS * 4);

  return {
    draw(f) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, f.width, f.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_3D, tex);
      for (let i = 0; i < 9; i++) rot[i] = f.rot[i] ?? 0;
      arcA.fill(0);
      arcB.fill(0);
      f.arcs.slice(0, MAX_ARCS).forEach((a, i) => {
        arcA.set([a.x0, a.y0, a.x1, a.y1], i * 4);
        arcB.set([a.grow, a.fade, a.seed, a.strength], i * 4);
      });
      gl.uniform2f(loc.c, f.cx, f.cy);
      gl.uniform1f(loc.px, f.px);
      gl.uniform1f(loc.dpr, f.dpr);
      gl.uniformMatrix3fv(loc.rot, false, rot);
      gl.uniform1f(loc.glow, f.glow);
      gl.uniform1f(loc.surge, f.surge);
      gl.uniform1f(loc.phase, f.phase);
      gl.uniform1f(loc.time, f.time);
      gl.uniform1f(loc.energy, f.energy);
      gl.uniform1f(loc.steps, f.steps);
      gl.uniform4fv(loc.arcA, arcA);
      gl.uniform4fv(loc.arcB, arcB);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteVertexArray(vao);
      gl.deleteTexture(tex);
    },
  };
}
