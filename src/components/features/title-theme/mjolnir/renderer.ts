/**
 * WebGL2 for the hammer: one program, one full-canvas triangle, a handful of
 * uniforms. A frame is drawn only when something about the hammer changed
 * (the loop sleeps at rest and the last frame stays on the canvas).
 */

import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders";

export interface HammerFrame {
  /** Canvas side, device px (square). */
  size: number;
  /** Device px per head width. */
  px: number;
  /** Hammer space -> view space, column-major 3x3. */
  rot: readonly number[];
  /** The strap: its anchor in view space (head widths) and its swing (rad, + = to the right). */
  strap: readonly [number, number, number, number];
  /** 1 on the letter, 0 in the air. */
  ground: number;
  /** A point light in hammer space and its strength (0 = off). */
  bolt: readonly [number, number, number, number];
  /** Governor level 2: no shadow march. */
  fast: boolean;
}

export interface HammerRenderer {
  draw(frame: HammerFrame): void;
  lost(): boolean;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[mjolnir] shader:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createHammerRenderer(canvas: HTMLCanvasElement): HammerRenderer | null {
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
    if (process.env.NODE_ENV !== "production") console.warn("[mjolnir] link:", gl.getProgramInfoLog(program));
    return null;
  }
  const vao = gl.createVertexArray();
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = { res: u("uRes"), px: u("uPx"), rot: u("uR"), strap: u("uStrap"), ground: u("uGround"), bolt: u("uBolt"), fast: u("uFast") };
  const rot = new Float32Array(9);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(f) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, f.size, f.size);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      rot.set(f.rot);
      gl.uniform2f(loc.res, f.size, f.size);
      gl.uniform1f(loc.px, f.px);
      gl.uniformMatrix3fv(loc.rot, false, rot);
      gl.uniform4f(loc.strap, f.strap[0], f.strap[1], f.strap[2], f.strap[3]);
      gl.uniform1f(loc.ground, f.ground);
      gl.uniform4f(loc.bolt, f.bolt[0], f.bolt[1], f.bolt[2], f.bolt[3]);
      gl.uniform1f(loc.fast, f.fast ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    lost: () => gl.isContextLost(),
    dispose() {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteVertexArray(vao);
    },
  };
}
