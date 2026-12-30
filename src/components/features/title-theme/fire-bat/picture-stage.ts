/** The photograph on the GPU: its masks, the way fire takes through it, its own flames, and one `draw`. */
import { rasterMask, readPixels } from "../kit";
import { packField, runFrom, shapeOf, GRID } from "./field";
import { createFluid, fluidPrograms, HEAT_UNIT, type FluidLook } from "./fluid";
import { createGpu } from "./gpu";
import { noiseTile, TILE } from "./noise";
import { BAT, MAN, SIZE } from "./outline";
import { KINDLE_FRAG, PICTURE_FRAG } from "./picture-shaders";
import type { BatNow } from "./sequence";

export interface PictureShot extends BatNow {
  time: number;
  dt: number;
  /** Whether its flames move (not at rest). */
  alive: boolean;
  crop: readonly [number, number, number, number];
  shake: readonly [number, number];
  /** The flare near the picture: x, y (picture px), strength, reach (px). */
  hand: readonly [number, number, number, number];
  tint: readonly [number, number, number];
  calm: readonly [number, number, number, number];
}

export interface PictureStage {
  readonly ready: boolean;
  readonly lost: boolean;
  /** Fire will come in here (picture px). */
  enter: (x: number, y: number) => void;
  draw: (shot: PictureShot) => void;
  dispose: () => void;
}

const UNIT = { uPhoto: 0, uMask: 1, uField: 2, uNoise: 3, uHeat: HEAT_UNIT } as const;
const LOOK: FluidLook = { rise: 620, curl: 2100, curlPx: 62, cool: 2.5, thin: 0.75, wind: 40 };

export function createPictureStage(canvas: HTMLCanvasElement, image: HTMLImageElement, small: boolean): PictureStage | null {
  const [w, h] = small ? [960, 540] : [1280, 720];
  const photo = readPixels(image, w, h);
  const mask = photo && rasterMask(640, 360, SIZE, [{ shapes: [MAN] }, { shapes: [BAT] }]);
  const gpu = photo && mask && createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  const shape = shapeOf(BAT);
  gpu.picture({ w, h, data: photo }, UNIT.uPhoto);
  gpu.picture({ w: 640, h: 360, data: soften(mask) }, UNIT.uMask);
  const field = gpu.picture({ w: GRID[0], h: GRID[1], data: packField(shape, runFrom(shape, 133, 489)) }, UNIT.uField);
  gpu.picture({ w: TILE, h: TILE, data: noiseTile(27) }, UNIT.uNoise, true);
  const programs = { kindle: gpu.program(KINDLE_FRAG), picture: gpu.program(PICTURE_FRAG) };
  const passes = fluidPrograms(gpu);
  const fluid = createFluid(gpu, passes, [SIZE.width, SIZE.height], small ? 10 : 8, small ? 4 : 3.2);
  let clean = true;
  let warm = false;
  return {
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    enter(x, y) {
      gpu.bind(UNIT.uField, field);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID[0], GRID[1], gl.RGBA, gl.UNSIGNED_BYTE, packField(shape, runFrom(shape, x, y)));
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(s) {
      if (gpu.lost || canvas.width < 2) return;
      const shared = { ...UNIT, uTime: s.time, uEdge: s.edge, uFill: s.fill, uBurn: s.burn, uGone: s.gone };
      // Once before anybody sees it: a program's first use must not wait for the visitor's click.
      const warmUp = !warm;
      warm = true;
      if ((s.alive || warmUp) && s.dt > 0) {
        clean = false;
        fluid.step(s.dt, s.time, LOOK, (what) => {
          if (what === "flow") return;
          programs.kindle.use({ ...shared, uFine: [1 / fluid.heat.w, 1 / fluid.heat.h] });
          gpu.triangle();
        });
      }
      if (!s.alive && !clean) {
        clean = true;
        fluid.clear();
      }
      gl.disable(gl.BLEND);
      gpu.bind(UNIT.uHeat, fluid.heat.texture);
      programs.picture.use({ ...shared, uRes: [canvas.width, canvas.height], uView: s.crop, uShake: s.shake, uHand: s.hand, uHandTint: s.tint, uCalm: s.calm, uEmber: s.ember, uFlash: s.flash });
      gpu.into(null);
      gpu.triangle();
    },
    dispose: () => gpu.dispose(),
  };
}

/** The edge of the bat a little soft (the photograph frays it further); his outline stays sharp, and blue is him with a margin. */
function soften(mask: Uint8ClampedArray): Uint8ClampedArray {
  const [w, h, r] = [640, 360, 2];
  const from = new Float32Array(w * h);
  const wide = 6;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let most = 0;
      for (const [dx, dy] of [[0, 0], [wide, 0], [-wide, 0], [0, wide], [0, -wide], [4, 4], [-4, 4], [4, -4], [-4, -4], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        most = Math.max(most, mask[(Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))) * 4]);
      }
      mask[(y * w + x) * 4 + 2] = most;
    }
  }
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let i = 0; i < from.length; i++) from[i] = mask[i * 4 + 1];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += from[Math.min(h - 1, Math.max(0, y + k * dy)) * w + Math.min(w - 1, Math.max(0, x + k * dx))];
        mask[(y * w + x) * 4 + 1] = sum / (2 * r + 1);
      }
    }
  }
  return mask;
}
