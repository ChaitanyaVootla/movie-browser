/** Draws the still with its effects into the canvas that lies on the backdrop, under the page's fades. */
import { rasterMask, type PictureView } from "../kit";
import { GRIPS, HIM, HOOD, SIGN, SIZE } from "./figure";
import { createGpu } from "./gl";
import { PICTURE_FRAG, PICTURE_VERT, RINGS } from "./shaders-picture";

export interface PictureFrame {
  /** x, y, radius, strength for each ring and the way it flies (cos, sin), in picture px. */
  rings: Float32Array;
  axes: Float32Array;
  count: number;
  /** For each grip: pulled out by (picture px), gone 0..1. */
  grips: readonly [{ slide: number; gone: number }, { slide: number; gone: number }];
  /** Light of a cut and a flash in a window: x, y, radius, strength (picture px), two of each. */
  cuts: readonly number[];
  flashes: readonly number[];
  sign: number;
}
export interface PictureStage {
  readonly ready: boolean;
  draw: (f: PictureFrame, view: PictureView) => void;
  dispose: () => void;
}

/** Where he is and where his hood is (r, g), for anything that has to pass behind him. */
export function himMask(w = 640, h = 360): Uint8ClampedArray | null {
  return rasterMask(w, h, SIZE, [{ shapes: HIM }, { shapes: HOOD }]);
}

export function createPictureStage(canvas: HTMLCanvasElement, photo: HTMLImageElement, mask: ImageData, lost: () => void): PictureStage | null {
  const gpu = createGpu(canvas, lost);
  if (!gpu) return null;
  const { gl } = gpu;
  const still = gpu.program(PICTURE_VERT, PICTURE_FRAG, []);
  const tPhoto = gpu.texture(photo, 0, 0, true);
  const tHim = gpu.texture(mask, 0, 0);
  const empty = gpu.mesh([]);
  const base = GRIPS.flatMap((g) => [...g.base, ...g.out]);
  return {
    get ready() {
      return still.ready && !gpu.lost;
    },
    draw(f, view) {
      if (!still.ready || gpu.lost) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gpu.bind(0, tPhoto);
      gpu.bind(1, tHim);
      gl.bindVertexArray(empty.vao);
      still.use({
        uCrop: view.crop,
        uPhoto: 0,
        uHim: 1,
        uRing: f.rings.subarray(0, RINGS * 4),
        uAxis: f.axes.subarray(0, RINGS * 2),
        uRings: Math.min(RINGS, f.count),
        uGrip: base,
        uPull: GRIPS.flatMap((g, i) => [g.half, g.length, f.grips[i].slide, f.grips[i].gone]),
        uCut: f.cuts,
        uFlash: f.flashes,
        uSign: f.sign,
        uNeonBox: SIGN,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose: gpu.dispose,
  };
}
