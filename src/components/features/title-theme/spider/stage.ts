/** The spider on the GPU: one small canvas that goes about with it. */
import { whenLinked, type Rect } from "../kit";
import { BONES } from "./anatomy";
import { piecemeal } from "./piecemeal";
import { HAIR_SIZES, HAIR_STRIDE, sculpt, SOLID_SIZES, SOLID_STRIDE, type Sculpture } from "./sculpt";
import { HAIR_FS, HAIR_VS, SHADE_FS, SHADE_VS, SOLID_FS, SOLID_VS } from "./shaders";
import type { V3 } from "./vec";

export interface SpiderLight {
  dir: V3;
  key: V3;
  sky: V3;
  bounce: V3;
  rimDir: V3;
  rim: V3;
}
export interface SpiderFrame {
  win: Rect;
  px: number;
  eye: V3;
  light: SpiderLight;
  /** The letters, hero px. */
  ink: Rect | null;
  floor: number;
  size: number;
  /** How strongly the glass shows its image, and how dark its shadow is. */
  mirror: number;
  shade: number;
  chest: V3;
  belly: V3;
  bones: Float32Array;
}
export interface Stage {
  readonly ready: boolean;
  draw: (f: SpiderFrame) => void;
  setInk: (mask: HTMLCanvasElement) => void;
  dispose: () => void;
}
/** Where the shadow is laid, again and again: a small ring round the light's own direction. */
const LAYS: readonly (readonly [number, number])[] = [[0, 0], [0.16, 0.05], [-0.07, 0.16], [-0.16, -0.06], [0.06, -0.16], [0.28, 0.2], [-0.26, 0.12], [0.02, -0.32]];

export function createStage(canvas: HTMLCanvasElement, hairs: number, onReady: () => void): Stage {
  let paint: ((f: SpiderFrame) => void) | null = null;
  let upload: ((mask: HTMLCanvasElement) => void) | null = null;
  let waitingInk: HTMLCanvasElement | null = null;
  let shape: Sculpture | null = null;
  let build: (() => void) | null = null;
  const stopShape = piecemeal(sculpt(hairs), (s) => {
    shape = s;
    build?.();
  });

  const unlink = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" },
    [[SOLID_VS, SOLID_FS], [HAIR_VS, HAIR_FS], [SHADE_VS, SHADE_FS]],
    "spider",
    (gl, solid, hair, shade) => {
      const ink = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, ink);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      upload = (mask) => {
        gl.bindTexture(gl.TEXTURE_2D, ink);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      };
      if (waitingInk) upload(waitingInk);
      const buffers: WebGLBuffer[] = [];
      const buffer = (target: number, data: ArrayBufferView) => {
        const b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(target, b);
        gl.bufferData(target, data, gl.STATIC_DRAW);
      };
      /** Attributes one after another; `slots` = their numbers in the shader. */
      const lay = (sizes: readonly number[], slots: readonly number[], stride: number, divisor = 0) => {
        let offset = 0;
        sizes.forEach((n, i) => {
          gl.enableVertexAttribArray(slots[i]);
          gl.vertexAttribPointer(slots[i], n, gl.FLOAT, false, stride * 4, offset * 4);
          gl.vertexAttribDivisor(slots[i], divisor);
          offset += n;
        });
      };
      const [body, coat] = [gl.createVertexArray(), gl.createVertexArray()];
      build = () => {
        if (!shape) return;
        gl.bindVertexArray(body);
        buffer(gl.ARRAY_BUFFER, shape.solid);
        // position, normal, colour, kind; the bone sits after the kind.
        lay([...SOLID_SIZES.slice(0, 3), 1, 1], [0, 1, 2, 3, 5], SOLID_STRIDE);
        buffer(gl.ELEMENT_ARRAY_BUFFER, shape.index);
        gl.bindVertexArray(coat);
        buffer(gl.ARRAY_BUFFER, Float32Array.from([0, -1, 0, 1, 0.34, -1, 0.34, 1, 0.68, -1, 0.68, 1, 1, -1, 1, 1]));
        lay([2], [0], 2);
        buffer(gl.ARRAY_BUFFER, shape.hair);
        lay(HAIR_SIZES, [1, 2, 3, 4, 6, 5], HAIR_STRIDE, 1);
        gl.bindVertexArray(null);
        paint = draw;
        onReady();
      };
      const where = [solid, hair, shade].map((p) => ({
        p, c: gl.getUniformLocation(p, "uC"), bone: gl.getUniformLocation(p, "uBone"), lay: gl.getUniformLocation(p, "uLay"),
      }));
      const pack = new Float32Array(48);
      const [solidAt, hairAt, shadeAt] = where;
      const start = (w: (typeof where)[number], f: SpiderFrame, mirror: boolean, alpha: number, depth?: number) => {
        gl.useProgram(w.p);
        pack[38] = mirror ? 1 : 0;
        pack[39] = alpha;
        if (depth !== undefined) pack[43] = depth;
        gl.uniform4fv(w.c, pack);
        gl.uniform4fv(w.bone, f.bones, 0, BONES * 12);
      };
      function draw(f: SpiderFrame): void {
        if (!shape || canvas.width < 2 || gl.isContextLost()) return;
        const solids = shape.index.length;
        pack.set([f.win.left, f.win.top, f.win.width, f.win.height, ...f.eye, f.px, ...f.light.dir, 0, ...f.light.key, 0, ...f.light.sky, 0, ...f.light.bounce, 0, ...f.light.rimDir, 0, ...f.light.rim, 0]);
        const r = f.ink;
        pack.set(r ? [r.left, r.top, r.width, r.height] : [-9e3, -9e3, 1, 1], 32);
        pack.set([f.floor, f.size, 0, 1, ...f.chest, 0.17 * f.size, ...f.belly, 0.2 * f.size], 36);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.bindTexture(gl.TEXTURE_2D, ink);
        const animal = (mirror: boolean, alpha: number, share: number) => {
          gl.depthFunc(gl.LEQUAL);
          gl.disable(gl.BLEND);
          start(solidAt, f, mirror, alpha);
          gl.bindVertexArray(body);
          gl.drawElements(gl.TRIANGLES, solids, gl.UNSIGNED_SHORT, 0);
          start(hairAt, f, mirror, alpha);
          gl.bindVertexArray(coat);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, Math.floor((shape?.hairs ?? 0) * share));
        };
        if (f.mirror > 0.01) {
          animal(true, f.mirror, 0.45);
          gl.clear(gl.DEPTH_BUFFER_BIT);
        }
        if (f.shade > 0.01) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          // Each layer lies at its own depth and only its first pixel counts, so no part of the body darkens another.
          gl.depthFunc(gl.LESS);
          gl.bindVertexArray(body);
          const chest = pack[43];
          const [lx, ly, lz] = f.light.dir;
          LAYS.forEach(([x, y], i) => {
            start(shadeAt, f, false, f.shade / LAYS.length * 1.35, 0.9 - i * 0.1);
            gl.uniform4f(shadeAt.lay, (-lx / Math.max(lz, 0.3)) * 0.55, (-ly / Math.max(lz, 0.3)) * 0.55 - 0.12, x, y);
            gl.drawElements(gl.TRIANGLES, solids, gl.UNSIGNED_SHORT, 0);
          });
          pack[43] = chest;
          gl.clear(gl.DEPTH_BUFFER_BIT);
        }
        animal(false, 1, 1);
        gl.bindVertexArray(null);
      }
      build();
      return () => {
        paint = null;
        build = null;
        upload = null;
        buffers.forEach((b) => gl.deleteBuffer(b));
        gl.deleteVertexArray(body);
        gl.deleteVertexArray(coat);
        gl.deleteTexture(ink);
      };
    },
  );
  return {
    get ready() {
      return paint !== null;
    },
    draw: (f) => paint?.(f),
    setInk: (mask) => {
      waitingInk = mask;
      upload?.(mask);
    },
    dispose: () => {
      stopShape();
      unlink();
    },
  };
}
