/**
 * WebGL2 for the hammer: one program, one full-canvas triangle, a handful of
 * uniforms. A frame is drawn only when something about the hammer changed
 * (the loop sleeps at rest and the last frame stays on the canvas).
 */

import { whenLinked } from "../kit/link";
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

const CONTEXT: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: "low-power",
  preserveDrawingBuffer: false,
};

/** Calls `start` with the renderer once its shader is linked (off the main thread); what it returns is the teardown. Returns how to end it all. */
export function createHammerRenderer(canvas: HTMLCanvasElement, start: (renderer: HammerRenderer) => () => void): () => void {
  return whenLinked(canvas, CONTEXT, [[VERTEX_SHADER, FRAGMENT_SHADER]], "mjolnir", (gl, program) => start(build(gl, program)));
}

function build(gl: WebGL2RenderingContext, program: WebGLProgram): HammerRenderer {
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
      gl.deleteVertexArray(vao);
    },
  };
}
