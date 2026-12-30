/** The canvas the moth lives on: buffers and one `draw`. Nothing is drawn unless asked; the last picture stays. */
import { whenLinked, type Rect } from "../kit";
import { BONES } from "./anatomy";
import { growCoat, STRAND, STRAND_SIZES } from "./fur";
import { piecemeal } from "./piecemeal";
import { COAT_FS, COAT_VS, DUST_FS, DUST_VS, SHADE_FS, SHADE_VS, VIEW_SIZE, WING_FS, WING_VS } from "./shaders";
import type { V3 } from "./vec";
import { paintWings, type WingSheet } from "./wing-paint";
import { WINGS } from "./wing-shape";

/** Numbers per wing: 3 rows of its hinge frame, (kind, side, fill, folds), (bend, twist, curl, ripple), (light, torn, glow, alpha). */
export const WING_ROW = 24;
export const MAX_WINGS = 260;
export const DUST_ROW = 10;
export const MAX_DUST = 320;

export interface Light {
  dir: V3;
  key: V3;
  sky: V3;
  rimDir: V3;
  rim: V3;
}
export interface MothFrame {
  win: Rect;
  px: number;
  eye: V3;
  size: number;
  light: Light;
  time: number;
  ink: Rect;
  beam: { x: number; y: number; nx: number; ny: number; half: number };
  /** Where the text under the title starts. */
  keep: number;
  /** How the air presses on the coat. */
  air: V3;
  bones: Float32Array;
  /** The moth itself is drawn. */
  body: boolean;
  /** Wings, farthest first; the first `others` of them stand in the dark behind. */
  wings: Float32Array;
  count: number;
  others: number;
  /** Shade on the letters: x, y, half width, half height; and how dark. */
  blobs: Float32Array;
  darks: Float32Array;
  dust: boolean;
}
export interface Stage {
  readonly ready: boolean;
  draw: (f: MothFrame) => void;
  setInk: (mask: HTMLCanvasElement) => void;
  /** Rows `from`.. of the dust buffer changed. */
  setDust: (rows: Float32Array, from: number, count: number) => void;
  dispose: () => void;
}
const GRID = [22, 16] as const;

export function createStage(canvas: HTMLCanvasElement, density: number, onReady: () => void): Stage {
  let paint: ((f: MothFrame) => void) | null = null;
  let upload: ((mask: HTMLCanvasElement) => void) | null = null;
  let send: Stage["setDust"] | null = null;
  let waitingInk: HTMLCanvasElement | null = null;
  let coat: Float32Array | null = null;
  let sheet: WingSheet | null = null;
  let build: (() => void) | null = null;
  const stops = [
    piecemeal(growCoat(density), (c) => {
      coat = c;
      stops.push(piecemeal(paintWings(), (s) => {
        sheet = s;
        build?.();
      }));
    }),
  ];

  const unlink = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" },
    [[COAT_VS, COAT_FS], [WING_VS, WING_FS], [SHADE_VS, SHADE_FS], [DUST_VS, DUST_FS]],
    "silk-moth",
    (gl, coatP, wingP, shadeP, dustP) => {
      const buffers: WebGLBuffer[] = [];
      const buffer = (target: number, data: ArrayBufferView | number, usage: number = gl.STATIC_DRAW) => {
        const b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(target, b);
        if (typeof data === "number") gl.bufferData(target, data, usage);
        else gl.bufferData(target, data, usage);
        return b;
      };
      const lay = (sizes: readonly number[], first: number, stride: number, divisor: number) => {
        let offset = 0;
        sizes.forEach((n, i) => {
          gl.enableVertexAttribArray(first + i);
          gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride * 4, offset * 4);
          gl.vertexAttribDivisor(first + i, divisor);
          offset += n;
        });
      };
      const texture = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
        return t;
      };
      const ink = texture();
      const scales = texture();
      upload = (mask) => {
        gl.bindTexture(gl.TEXTURE_2D, ink);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      };
      if (waitingInk) upload(waitingInk);

      const [coatA, wingA, flatA, dustA] = [0, 1, 2, 3].map(() => gl.createVertexArray());
      let strands = 0;
      const cells = GRID[0] * GRID[1] * 6;
      gl.bindVertexArray(wingA);
      const [grid, index]: [number[], number[]] = [[], []];
      for (let j = 0; j <= GRID[1]; j++) for (let i = 0; i <= GRID[0]; i++) {
        grid.push(i / GRID[0], j / GRID[1]);
        if (i === GRID[0] || j === GRID[1]) continue;
        const a = j * (GRID[0] + 1) + i;
        index.push(a, a + 1, a + GRID[0] + 1, a + 1, a + GRID[0] + 2, a + GRID[0] + 1);
      }
      buffer(gl.ARRAY_BUFFER, Float32Array.from(grid));
      lay([2], 0, 2, 0);
      buffer(gl.ELEMENT_ARRAY_BUFFER, Uint16Array.from(index));
      const wingB = buffer(gl.ARRAY_BUFFER, MAX_WINGS * WING_ROW * 4, gl.DYNAMIC_DRAW);
      lay([4, 4, 4, 4, 4, 4], 1, WING_ROW, 1);
      gl.bindVertexArray(flatA);
      buffer(gl.ARRAY_BUFFER, Float32Array.from([0, 0, 1, 0, 0, 1, 1, 1]));
      lay([2], 0, 2, 0);
      gl.bindVertexArray(dustA);
      const dustB = buffer(gl.ARRAY_BUFFER, new Float32Array(MAX_DUST * DUST_ROW).fill(-99), gl.DYNAMIC_DRAW);
      lay([4, 4, 2], 0, DUST_ROW, 0);
      send = (rows, from, count) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, dustB);
        gl.bufferSubData(gl.ARRAY_BUFFER, from * DUST_ROW * 4, rows, from * DUST_ROW, count * DUST_ROW);
      };

      const at = (p: WebGLProgram, names: readonly string[]) => names.map((n) => gl.getUniformLocation(p, n));
      const views = [coatP, wingP, shadeP, dustP].map((p) => ({ p, c: gl.getUniformLocation(p, "uC") }));
      const [bone] = at(coatP, ["uBone"]);
      const [boxU, partU, sWing, sInk] = at(wingP, ["uBox", "uPart", "sWing", "sInk"]);
      const [blobU, darkU] = at(shadeP, ["uBlob", "uDark"]);
      const view = new Float32Array(VIEW_SIZE * 4);
      let dusted = false;
      const start = (i: number) => {
        gl.useProgram(views[i].p);
        gl.uniform4fv(views[i].c, view);
      };
      const draw = (f: MothFrame) => {
        if (canvas.width < 2 || gl.isContextLost()) return;
        const { light: l, beam: b } = f;
        view.set([f.win.left, f.win.top, f.win.width, f.win.height, ...f.eye, f.px, ...l.dir, f.size, ...l.key, f.time, ...l.sky, 0, ...l.rimDir, 0, ...l.rim, 0]);
        view.set([f.ink.left, f.ink.top, f.ink.width, f.ink.height, b.x, b.y, b.nx, b.ny, ...f.air, -3, f.keep, 1 / b.half, 0, 0], 28);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, scales);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, ink);
        gl.disable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        if (f.count > 0) {
          gl.bindVertexArray(wingA);
          gl.bindBuffer(gl.ARRAY_BUFFER, wingB);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.wings, 0, f.count * WING_ROW);
          start(1);
          if (f.others > 0) gl.drawElementsInstanced(gl.TRIANGLES, cells, gl.UNSIGNED_SHORT, 0, f.others);
        }
        if (f.darks.some((d) => d > 0.01)) {
          gl.bindVertexArray(flatA);
          start(2);
          gl.uniform4fv(blobU, f.blobs);
          gl.uniform1fv(darkU, f.darks);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.enable(gl.DEPTH_TEST);
        if (f.body) {
          gl.bindVertexArray(coatA);
          start(0);
          gl.uniform4fv(bone, f.bones, 0, BONES * 12);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, strands);
          const own = f.count - f.others;
          if (own > 0) {
            gl.bindVertexArray(wingA);
            gl.bindBuffer(gl.ARRAY_BUFFER, wingB);
            // The moth's own rows, moved to the front of the buffer.
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.wings, f.others * WING_ROW, own * WING_ROW);
            start(1);
            gl.drawElementsInstanced(gl.TRIANGLES, cells, gl.UNSIGNED_SHORT, 0, own);
          }
        }
        // Drawn once at the start as well (all rows are dead then), so that the first dust does not wait for the driver.
        if (f.dust || !dusted) {
          dusted = true;
          gl.disable(gl.DEPTH_TEST);
          gl.bindVertexArray(dustA);
          start(3);
          gl.drawArrays(gl.POINTS, 0, MAX_DUST);
        }
        gl.bindVertexArray(null);
      };
      build = () => {
        if (!coat || !sheet) return;
        strands = coat.length / STRAND;
        gl.bindVertexArray(coatA);
        buffer(gl.ARRAY_BUFFER, Float32Array.from([0, -1, 0, 1, 0.25, -1, 0.25, 1, 0.5, -1, 0.5, 1, 0.77, -1, 0.77, 1, 1, -1, 1, 1]));
        lay([2], 0, 2, 0);
        buffer(gl.ARRAY_BUFFER, coat);
        lay(STRAND_SIZES, 1, STRAND, 1);
        gl.bindVertexArray(null);
        gl.bindTexture(gl.TEXTURE_2D, scales);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.useProgram(wingP);
        gl.uniform4fv(boxU, WINGS.flatMap((w) => [...w.box]));
        gl.uniform4fv(partU, sheet.parts.flat());
        gl.uniform1i(sWing, 1);
        gl.uniform1i(sInk, 0);
        paint = draw;
        onReady();
      };
      build();
      return () => {
        paint = null;
        build = null;
        upload = null;
        send = null;
        buffers.forEach((b) => gl.deleteBuffer(b));
        for (const a of [coatA, wingA, flatA, dustA]) gl.deleteVertexArray(a);
        gl.deleteTexture(ink);
        gl.deleteTexture(scales);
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
    setDust: (rows, from, count) => send?.(rows, from, count),
    dispose: () => {
      stops.forEach((s) => s());
      unlink();
    },
  };
}
