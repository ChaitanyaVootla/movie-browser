/** The two canvases: the photograph itself under the page's fades, and our field over them. Both read the same wind. */
import { rasterMask } from "../kit";
import { CELL, LOOKS, paintLook } from "./ears";
import { createGpu, type Gpu, type Program, type Uniform } from "./gpu";
import { noiseTile, TILE } from "./noise";
import { BODY, MAN, SIZE } from "./outline";
import { BIRD_FRAG, BIRD_VERT, GROUND_FRAG, PATCH_FRAG, PATCH_VERT, PICTURE_FRAG, SEGMENTS, SPECK_FRAG, SPECK_VERT, STALK_FRAG, STALK_VERT } from "./shaders";
import { STALK } from "./stand";
import type { Patch } from "./strip";
import { COLS, ROWS } from "./wind";

const UNIT = { uWind: 0, uNoise: 1, uPhoto: 2, uMask: 3, uStripMap: 4, uEars: 5 } as const;
/** Floats per speck and per bird. */
export const DOT = 8;
export const MAX_SPECKS = 220;
export const MAX_BIRDS = 40;

/** What both canvases need of the moment. */
export interface Air {
  wind: Float32Array;
  uniforms: Record<string, Uniform>;
  /** The page's own numbers: a new object only when the layout changes. */
  fixed: Record<string, Uniform>;
}

export interface Stage {
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

/** Half the width of the margin's blur, texels of 4 picture pixels. */
const SOFT = 6;

/** The man: red with a wide soft margin, where nothing moves; green his own outline, which the sunlight leaves alone. */
function manMask(): { w: number; h: number; data: Uint8Array } | null {
  const [w, h] = [320, 180];
  const raw = rasterMask(w, h, SIZE, [{ shapes: [MAN] }, { shapes: BODY }]);
  if (!raw) return null;
  let from = Float32Array.from({ length: w * h }, (_, i) => raw[i * 4]);
  // Two box blurs each way, as running sums.
  for (const step of [1, w, 1, w]) {
    const to = new Float32Array(from.length);
    const [lines, length, next] = step === 1 ? [h, w, w] : [w, h, 1];
    for (let l = 0; l < lines; l++) {
      const at = (k: number) => l * next + Math.min(length - 1, Math.max(0, k)) * step;
      let sum = 0;
      for (let k = -SOFT; k <= SOFT; k++) sum += from[at(k)];
      for (let k = 0; k < length; k++) {
        to[at(k)] = sum / (SOFT * 2 + 1);
        sum += from[at(k + SOFT + 1)] - from[at(k - SOFT)];
      }
    }
    from = to;
  }
  const data = new Uint8Array(w * h * 4);
  // Fully still for a margin round him, then easing off.
  for (let i = 0; i < w * h; i++) data.set([Math.min(255, from[i] * 3.4), raw[i * 4 + 1], 0, 255], i * 4);
  return { w, h, data };
}

function shared(gpu: Gpu, photo: HTMLImageElement): { wind: WebGLTexture } {
  const { gl } = gpu;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const wind = gpu.texture(UNIT.uWind, gl.TEXTURE_2D, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, COLS, ROWS, 0, gl.RGBA, gl.FLOAT, null);
  gpu.texture(UNIT.uNoise, gl.TEXTURE_2D, true, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile(98));
  gl.generateMipmap(gl.TEXTURE_2D);
  gpu.texture(UNIT.uPhoto);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.generateMipmap(gl.TEXTURE_2D);
  const mask = manMask();
  gpu.texture(UNIT.uMask, gl.TEXTURE_2D, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mask?.w ?? 1, mask?.h ?? 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask?.data ?? new Uint8Array(4));
  return { wind };
}

function blowInto(gpu: Gpu, wind: WebGLTexture, data: Float32Array): void {
  const { gl } = gpu;
  gl.activeTexture(gl.TEXTURE0 + UNIT.uWind);
  gl.bindTexture(gl.TEXTURE_2D, wind);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.FLOAT, data);
}

export interface PictureStage extends Stage {
  /** `top`: nothing above this share of the canvas changes (0 = redraw all of it). */
  draw: (air: Air, crop: readonly [number, number, number, number], top: number) => void;
}

export function createPictureStage(canvas: HTMLCanvasElement, photo: HTMLImageElement): PictureStage | null {
  const gpu = createGpu(canvas, true);
  if (!gpu) return null;
  const { gl } = gpu;
  const { wind } = shared(gpu, photo);
  const picture = gpu.program(PICTURE_FRAG);
  let whole = true;
  let fixed: { from: object | null; all: Record<string, Uniform> } = { from: null, all: {} };
  return {
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    draw(air, crop, top) {
      if (gpu.lost || canvas.width < 2) return;
      blowInto(gpu, wind, air.wind);
      gpu.into(null);
      gl.disable(gl.BLEND);
      // Only the field moves; the hills are drawn while the sun crosses them (and once more after it).
      const rows = Math.ceil(canvas.height * (1 - top));
      if (top > 0 && !whole) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, canvas.width, rows);
      }
      whole = top <= 0;
      if (fixed.from !== air.fixed) fixed = { from: air.fixed, all: { ...UNIT, ...air.fixed, uCrop: crop, uRes: [canvas.width, canvas.height] } };
      picture.use(air.uniforms, fixed.all);
      gpu.triangle();
      gl.disable(gl.SCISSOR_TEST);
    },
    dispose: () => gpu.dispose(),
  };
}

export interface FieldStage extends Stage {
  /** Lays the strip and plants the stalks; once per layout. */
  lay: (strip: readonly [number, number, number, number], plan: readonly Patch[], stalks: Float32Array) => void;
  draw: (air: Air, live: { specks: Float32Array; speckCount: number; birds: Float32Array; birdCount: number }) => void;
}

export function createFieldStage(canvas: HTMLCanvasElement, photo: HTMLImageElement): FieldStage | null {
  const gpu = createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  const { wind } = shared(gpu, photo);
  const programs = {
    patch: gpu.program(PATCH_FRAG, PATCH_VERT),
    ground: gpu.program(GROUND_FRAG),
    stalk: gpu.program(STALK_FRAG, STALK_VERT, ["aA", "aB", "aC"]),
    speck: gpu.program(SPECK_FRAG, SPECK_VERT, ["aA", "aB"]),
    bird: gpu.program(BIRD_FRAG, BIRD_VERT, ["aA", "aB"]),
  };
  // The painted ears, one strip at a time between the page's own work.
  const mips = Math.floor(Math.log2(CELL.h)) + 1;
  gpu.texture(UNIT.uEars, gl.TEXTURE_2D_ARRAY);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mips, gl.RGBA8, CELL.w, CELL.h, LOOKS);
  let painted = 0;
  let timer = window.setTimeout(function next() {
    if (gpu.lost) return;
    const look = paintLook(painted);
    if (look) {
      gl.activeTexture(gl.TEXTURE0 + UNIT.uEars);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, painted, CELL.w, CELL.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, look);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    if (++painted < LOOKS) timer = window.setTimeout(next, 0);
    else gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }, 0);

  const instances = (floats: number, attributes: number, usage: number, bytes: number) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (bytes) gl.bufferData(gl.ARRAY_BUFFER, bytes, usage);
    for (let i = 0; i < attributes; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, floats * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    return { vao, buffer };
  };
  const stalks = instances(STALK, 3, gl.STATIC_DRAW, 0);
  const specks = instances(DOT, 2, gl.DYNAMIC_DRAW, MAX_SPECKS * DOT * 4);
  const birds = instances(DOT, 2, gl.DYNAMIC_DRAW, MAX_BIRDS * DOT * 4);
  let count = 0;
  let warm = false;
  let fixed: { from: object | null; all: Record<string, Uniform> } = { from: null, all: {} };
  let box: readonly [number, number, number, number] = [0, 0, 1, 1];
  let strip: { frame: WebGLFramebuffer; texture: WebGLTexture } | null = null;

  const swarm = (program: Program, of: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer }, data: Float32Array, n: number, uniforms: Record<string, Uniform>) => {
    if (n < 1) return;
    gl.bindVertexArray(of.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, of.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * DOT);
    program.use(uniforms, fixed.all);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };

  return {
    get ready() {
      return gpu.ready && painted >= LOOKS;
    },
    get lost() {
      return gpu.lost;
    },
    lay(at, plan, planted) {
      if (gpu.lost) return;
      box = at;
      const k = Math.min(1, 2048 / (at[2] - at[0]));
      const [w, h] = [Math.round((at[2] - at[0]) * k), Math.round((at[3] - at[1]) * k)];
      if (strip) {
        gl.deleteFramebuffer(strip.frame);
        gl.deleteTexture(strip.texture);
      }
      strip = gpu.target(UNIT.uStripMap, w, h);
      gpu.into({ ...strip, w, h });
      gl.clearColor(0.15, 0.17, 0.18, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.bindVertexArray(null);
      const whole: Patch = { x: 0, y: at[1], w: SIZE.width, h: SIZE.height - at[1], sx: 0, sy: at[1], zoom: 1 };
      [whole, ...plan].forEach((p, i) => {
        programs.patch.use({ ...UNIT, uStrip: at, uBox: [p.x, p.y, p.w, p.h], uFrom: [p.sx, p.sy, p.zoom, i ? 1 : 0] });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      gl.activeTexture(gl.TEXTURE0 + UNIT.uStripMap);
      gl.generateMipmap(gl.TEXTURE_2D);
      count = planted.length / STALK;
      gl.bindBuffer(gl.ARRAY_BUFFER, stalks.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, planted, gl.STATIC_DRAW);
    },
    draw(air, live) {
      if (gpu.lost || !strip || canvas.width < 2) return;
      blowInto(gpu, wind, air.wind);
      if (fixed.from !== air.fixed) fixed = { from: air.fixed, all: { ...UNIT, ...air.fixed, uStrip: box, uRes: [canvas.width, canvas.height] } };
      gpu.into(null);
      gl.clearColor(0, 0, 0, 0);
      gl.disable(gl.BLEND);
      programs.ground.use(air.uniforms, fixed.all);
      gpu.triangle();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      programs.stalk.use(air.uniforms, fixed.all);
      gl.bindVertexArray(stalks.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, count);
      // Both once with nothing to show: a program's first draw costs a moment, and that must not be the click's.
      swarm(programs.speck, specks, live.specks, warm ? live.speckCount : 1, air.uniforms);
      swarm(programs.bird, birds, live.birds, warm ? live.birdCount : 1, air.uniforms);
      warm = true;
    },
    dispose() {
      window.clearTimeout(timer);
      gpu.dispose();
    },
  };
}
