/** The photograph on the GPU: the storm wall that moves, the lightning in it, and the light of both fires. */
import { rasterMask, readPixels } from "../kit";
import { createGpu } from "./gpu";
import { stormNoise, TILE } from "./noise";
import { peopleMask, SAND_Y, SIZE } from "./people";
import { PICTURE_FRAG, PIECE_FRAG, PIECE_VERT, PLATE_FRAG } from "./picture-shaders";
import { PIECE, type Bolt } from "./storm";

export interface PictureShot {
  time: number;
  blown: number;
  crop: readonly [number, number, number, number];
  /** The guitar's fire: x, y (picture px), strength, reach (px). */
  fire: readonly [number, number, number, number];
  bolt: Bolt | null;
  /** How bright the bolt is now. */
  flash: number;
}
export interface PictureStage {
  readonly ready: boolean;
  readonly lost: boolean;
  draw: (shot: PictureShot) => void;
  dispose: () => void;
}

const UNIT = { uPhoto: 0, uMask: 1, uPlate: 2, uNoise: 3 } as const;
const MASK = [640, 360] as const;
const MOST_PIECES = 420;

/** Red = the people, without the sky between their arms and legs; blue = them with a soft margin, where nothing may drift. */
export function peoplePixels(): Uint8ClampedArray | null {
  const mask = rasterMask(MASK[0], MASK[1], SIZE, peopleMask());
  if (!mask) return null;
  const [w, h] = MASK;
  let from = new Float32Array(w * h);
  for (let i = 0; i < from.length; i++) from[i] = mask[i * 4] = (mask[i * 4] * (255 - mask[i * 4 + 1])) / 255;
  // Two box blurs each way: a running sum, so its width costs nothing.
  for (const r of [7, 5]) for (const [step, line, n, lines] of [[1, w, w, h], [w, 1, h, w]] as const) {
    const to = new Float32Array(w * h);
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const at = (k: number) => from[l * line + Math.min(n - 1, Math.max(0, k)) * step];
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let k = 0; k < n; k++) {
        to[l * line + k * step] = sum / (2 * r + 1);
        sum += at(k + r + 1) - at(k - r);
      }
    }
    from = to;
  }
  for (let i = 0; i < from.length; i++) mask[i * 4 + 2] = Math.min(255, from[i] * 5);
  return mask;
}
export const MASK_SIZE = MASK;

export function createPictureStage(canvas: HTMLCanvasElement, image: HTMLImageElement, mask: Uint8ClampedArray, small: boolean): PictureStage | null {
  const [w, h] = small ? [960, 540] : [1280, 720];
  const photo = readPixels(image, w, h);
  const gpu = photo && createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  gpu.picture({ w, h, data: photo }, UNIT.uPhoto);
  gpu.picture({ w: MASK[0], h: MASK[1], data: mask }, UNIT.uMask);
  gpu.picture({ w: TILE, h: TILE, data: stormNoise() }, UNIT.uNoise, true);
  const programs = { plate: gpu.program(PLATE_FRAG), picture: gpu.program(PICTURE_FRAG), piece: gpu.program(PIECE_FRAG, PIECE_VERT, ["aAt", "aTint"]) };
  const plate = gpu.buffer(w, h, true);
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, MOST_PIECES * PIECE * 4, gl.DYNAMIC_DRAW);
  for (const [i, n, at] of [[0, 4, 0], [1, 2, 16]] as const) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, PIECE * 4, at);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let laid = false;
  let sent: Bolt | null = null;
  return {
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    draw(s) {
      if (gpu.lost || canvas.width < 2) return;
      gl.disable(gl.BLEND);
      if (!laid) {
        laid = true;
        programs.plate.use({ ...UNIT, uRes: [w, h] });
        gpu.into(plate);
        gpu.triangle();
        gpu.bind(UNIT.uPlate, plate.texture);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      const at = s.bolt?.heart ?? { x: 0, y: 0 };
      gpu.into(null);
      programs.picture.use({ ...UNIT, uRes: [canvas.width, canvas.height], uView: s.crop, uTime: s.time, uBlown: s.blown, uGround: SAND_Y, uFire: s.fire, uBolt: [at.x, at.y, s.flash, s.flash] });
      gpu.triangle();
      if (!s.bolt || s.flash < 0.01) return;
      const count = Math.min(MOST_PIECES, s.bolt.count);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      if (sent !== s.bolt) gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.bolt.pieces, 0, count * PIECE);
      sent = s.bolt;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao);
      const k = Math.min(1.3, s.flash);
      for (const [wide, tint] of [[9, [0.05, 0.085, 0.1]], [3, [0.16, 0.24, 0.27]], [1, [1, 1.05, 1]]] as const) {
        programs.piece.use({ ...UNIT, uView: s.crop, uWide: wide, uTint: tint.map((c) => c * k) });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      }
    },
    dispose: () => gpu.dispose(),
  };
}
