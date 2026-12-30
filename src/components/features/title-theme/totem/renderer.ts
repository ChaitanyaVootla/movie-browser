/**
 * WebGL2 for the top: one program, one full-canvas triangle, a handful of
 * uniforms per frame. The canvas is small (a box around the top and its
 * shadow), so the whole frame is a single cheap draw call.
 */

import { whenLinked } from "../kit/link";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";

export interface TopFrame {
  /** Canvas size, device px. */
  width: number;
  height: number;
  /** The point on the roof, device px from the canvas top-left. */
  baseX: number;
  baseY: number;
  /** Device px per top height. */
  scale: number;
  axis: readonly [number, number, number];
  spin: number;
  /** Streak half-width, rad. */
  blur: number;
  full: boolean;
  alpha: number;
  /** The slab's centre relative to the point, world top heights (x right, y away). */
  slab: readonly [number, number];
}

export interface TopRenderer {
  draw(frame: TopFrame): void;
  clear(): void;
  dispose(): void;
}

/** Camera elevation over the implied surface: low, like the film's last shot at table height. */
export const CAMERA_ELEVATION = (18 * Math.PI) / 180;
/** Toward the key light: high, behind and to the right (the hero's steel sky), so a short shadow falls forward-left. */
const LIGHT: [number, number, number] = (() => {
  const v: [number, number, number] = [0.5, 0.4, 0.85];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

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
export function createTopRenderer(canvas: HTMLCanvasElement, start: (renderer: TopRenderer) => () => void): () => void {
  return whenLinked(canvas, CONTEXT, [[VERTEX_SHADER, FRAGMENT_SHADER]], "totem", (gl, program) => start(build(gl, program)));
}

function build(gl: WebGL2RenderingContext, program: WebGLProgram): TopRenderer {
  const vao = gl.createVertexArray();
  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = {
    res: u("uRes"),
    base: u("uBase"),
    scale: u("uScale"),
    axis: u("uAxis"),
    spin: u("uSpin"),
    blur: u("uBlur"),
    elev: u("uElev"),
    light: u("uLight"),
    full: u("uFull"),
    alpha: u("uAlpha"),
    slab: u("uSlab"),
  };
  gl.useProgram(program);
  gl.uniform1f(loc.elev, CAMERA_ELEVATION);
  gl.uniform3f(loc.light, LIGHT[0], LIGHT[1], LIGHT[2]);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(f) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, f.width, f.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(loc.res, f.width, f.height);
      gl.uniform2f(loc.base, f.baseX, f.baseY);
      gl.uniform1f(loc.scale, f.scale);
      gl.uniform3f(loc.axis, f.axis[0], f.axis[1], f.axis[2]);
      gl.uniform1f(loc.spin, f.spin);
      gl.uniform1f(loc.blur, f.blur);
      gl.uniform1f(loc.full, f.full ? 1 : 0);
      gl.uniform1f(loc.alpha, f.alpha);
      gl.uniform2f(loc.slab, f.slab[0], f.slab[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    clear() {
      if (gl.isContextLost()) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dispose() {
      gl.deleteVertexArray(vao);
    },
  };
}
