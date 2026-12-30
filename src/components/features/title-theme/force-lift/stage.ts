/** Draws one moment: the waves, what is mirrored in them, the picture's flat, and everything in the air. */
import { rasterMask, readPixels, type PictureView } from "../kit";
import { flatUniforms, type Flat } from "./flat";
import { createGpu, type Surface } from "./gpu";
import { FIGURES, HORIZON, SIZE } from "./picture-shape";
import type { Atlas } from "./pieces";
import { MAX_SLABS, SLAB_FRAG, SLAB_VERT, SLICES, THING_ATTRIBUTES, THING_FRAG, THING_VERT } from "./shaders";
import { MIRROR_FRAG, POKE_FRAG, POKE_VERT, QUAD_VERT, TITLE_WATER_FRAG, WAVE_FRAG } from "./water-shaders";

/** Floats per slab: x, y, half w, half h · its cell · yaw, pitch, roll, thickness · ground y, wet, hides behind the two, alpha. */
export const SLAB = 16;
export const MAX_THINGS = 900;
export const MAX_POKES = 90;

export interface StageSize {
  width: number;
  height: number;
  /** Backing pixels per css px. */
  ratio: number;
  flat: Flat;
  view: PictureView;
  unit: number;
  /** Free height under the title before the page's text begins, where that text lies (x, width), and where the title's water fades in on the left. */
  room: number;
  text: readonly [number, number, number, number];
  phone: boolean;
  /** The things in the air pass behind the two in the picture. */
  hide: boolean;
}

export interface Shot {
  time: number;
  /** Steps of the waves to take, and pokes to put in first (4 floats each). */
  steps: number;
  pokes: Float32Array;
  pokeCount: number;
  slabs: Float32Array;
  slabCount: number;
  /** Clear rim round every piece in its cell (px). */
  pad: number;
  /** Index of the slab in the visitor's hand (drawn over everything), or -1. */
  held: number;
  things: Float32Array;
  thingCount: number;
  /** The first of them are behind the letters. */
  behind: number;
  /** 0..1: fades the waves out before the water sleeps. */
  alive: number;
  dry: number;
  dryFrom: number;
  /** Whether the page's own logo is hidden and the letters are drawn here. */
  letters: boolean;
}

export interface Stage {
  readonly ready: boolean;
  readonly lost: boolean;
  size: (s: StageSize) => void;
  atlas: (a: Atlas) => void;
  draw: (shot: Shot, strip: CanvasRenderingContext2D | null) => void;
  dispose: () => void;
}

/** The strip of the still kept at full size starts a little above its horizon. */
const STRIP_TOP = (HORIZON - 8) / SIZE.height;
const UNITS = { uSim: 0, uMirrorTex: 1, uAtlas: 2, uSky: 3, uMask: 4, uPhoto: 5 } as const;

export function createStage(canvas: HTMLCanvasElement, still: HTMLImageElement, small: boolean, calm: boolean): Stage | null {
  const sky = readPixels(still, 160, 90);
  const mask = sky && rasterMask(640, 360, SIZE, [{ shapes: FIGURES }]);
  const gpu = sky && mask && createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  const skyTexture = gpu.picture({ data: sky, w: 160, h: 90 });
  const maskTexture = gpu.picture({ data: mask, w: 640, h: 360 });
  let photo: WebGLTexture | null = null;
  if (!small) {
    const crop = document.createElement("canvas");
    crop.width = SIZE.width;
    crop.height = Math.round(SIZE.height * (1 - STRIP_TOP));
    crop.getContext("2d")?.drawImage(still, 0, STRIP_TOP * still.naturalHeight, still.naturalWidth, (1 - STRIP_TOP) * still.naturalHeight, 0, 0, crop.width, crop.height);
    photo = gpu.picture(crop);
  }
  // Reduced motion: the water never moves, so nothing is compiled to move it.
  const wave = calm ? null : gpu.program(QUAD_VERT, WAVE_FRAG);
  const poke = calm ? null : gpu.program(POKE_VERT, POKE_FRAG, ["aPoke"]);
  const slab = gpu.program(SLAB_VERT, SLAB_FRAG);
  const thing = gpu.program(THING_VERT, THING_FRAG, THING_ATTRIBUTES);
  const titleWater = gpu.program(QUAD_VERT, TITLE_WATER_FRAG);
  const flatWater = small ? null : gpu.program(QUAD_VERT, MIRROR_FRAG);
  const pokeQuads = gpu.quads(1);
  const thingQuads = gpu.quads(3);
  const grid: [number, number] = small ? [360, 96] : [640, 224];
  let sims = [gpu.surface(...grid, true), gpu.surface(...grid, true)];
  let mirror: Surface | null = null;
  let atlasTexture: WebGLTexture | null = null;
  let s: StageSize | null = null;

  return {
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    size(next) {
      const band = next.height - next.flat.base + 2;
      const q = Math.min(1, next.ratio * 0.75);
      const [w, h] = [Math.max(8, Math.round(next.width * q)), Math.max(8, Math.round(band * q))];
      if (!mirror || mirror.w !== w || mirror.h !== h) {
        gpu.free(mirror);
        mirror = gpu.surface(w, h, false);
      }
      s = next;
    },
    atlas(a) {
      gl.deleteTexture(atlasTexture);
      atlasTexture = gpu.picture(a);
    },
    draw(shot, strip) {
      if (!s || !mirror || !atlasTexture || gpu.lost || canvas.width < 2) return;
      const { width, height, flat, view, unit, ratio } = s;
      const flatU = flatUniforms(flat);
      const pic = [view.x, view.y, 1 / (SIZE.width * view.scale), 1 / (SIZE.height * view.scale)];
      const screen = [0, 0, width, height];
      const band = [0, flat.base - 2, width, height - flat.base + 2];
      gpu.bind(UNITS.uAtlas, atlasTexture);
      gpu.bind(UNITS.uSky, skyTexture);
      gpu.bind(UNITS.uMask, maskTexture);

      if (poke && shot.pokeCount) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gpu.into(sims[0]);
        poke.use({ uGrid: grid });
        pokeQuads.load(shot.pokes, shot.pokeCount);
        pokeQuads.draw(0, shot.pokeCount);
      }
      gl.disable(gl.BLEND);
      for (let i = 0; wave && i < shot.steps; i++) {
        gpu.into(sims[1]);
        gpu.bind(UNITS.uSim, sims[0].texture);
        wave.use({ uSim: UNITS.uSim, uDamp: 0.988, uQuad: [0, 0, 1, 1], uView: [0, 0, 1, 1], uFlip: 1 });
        gpu.plain(1);
        sims = [sims[1], sims[0]];
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      thingQuads.load(shot.things, shot.thingCount);

      const slabs = (first: number, n: number, common: Record<string, number | number[]>) => {
        if (n <= 0) return;
        slab.use({ uSlab: shot.slabs, uFirst: first, uPad: shot.pad, uAtlas: UNITS.uAtlas, uMask: UNITS.uMask, uPic: pic, uHide: s?.hide ? 1 : 0, ...common });
        gpu.plain(n * SLICES);
      };
      const things = (common: Record<string, number | number[]>, first = 0, n = shot.thingCount) => {
        thing.use({ uSky: UNITS.uSky, uMask: UNITS.uMask, uPic: pic, uHide: s?.hide ? 1 : 0, uTime: shot.time, ...common });
        thingQuads.draw(first, n - first);
      };
      const inWater = { uView: band, uFlip: 1, uMirror: 1 };
      gpu.into(mirror);
      gl.clear(gl.COLOR_BUFFER_BIT);
      slabs(0, Math.min(MAX_SLABS, shot.slabCount), inWater);
      things(inWater);

      gpu.into(null);
      gpu.bind(UNITS.uSim, sims[0].texture);
      gpu.bind(UNITS.uMirrorTex, mirror.texture);
      const water = { uSim: UNITS.uSim, uMirrorTex: UNITS.uMirrorTex, uBand: band, uHero: [width, height], uUnit: unit, uAlive: shot.alive, uView: screen, uFlip: -1, ...flatU };
      if (strip && photo && flatWater) {
        // The picture's part is drawn here first and handed to the canvas that lies on the still, under the page's fades.
        const top = Math.max(0, view.y + STRIP_TOP * SIZE.height * view.scale);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gpu.bind(UNITS.uPhoto, photo);
        flatWater.use({ ...water, uQuad: [flat.from, top, width - flat.from, height - top], uPhoto: UNITS.uPhoto, uMask: UNITS.uMask, uPic: pic, uStrip: [STRIP_TOP, HORIZON / SIZE.height, 0, 0], uDry: shot.dry, uFrom: shot.dryFrom, uTime: shot.time });
        gpu.plain(1);
        const c = strip.canvas;
        strip.clearRect(0, 0, c.width, c.height);
        const [sx, sy] = [flat.from * ratio, top * ratio];
        strip.drawImage(canvas, sx, sy, canvas.width - sx, canvas.height - sy, 0, 0, c.width, c.height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      const deep = Math.min(height - flat.base, Math.max(s.room * 1.2, 62 * unit));
      titleWater.use({ ...water, uQuad: [0, flat.base - 16 * unit, flat.to, 16 * unit + deep], uRoom: s.room, uText: s.text });
      gpu.plain(1);
      const inAir = { uView: screen, uFlip: -1, uMirror: 0 };
      things(inAir, 0, shot.behind);
      if (shot.letters) {
        const n = Math.min(MAX_SLABS, shot.slabCount);
        if (shot.held < 0) slabs(0, n, inAir);
        else {
          slabs(0, shot.held, inAir);
          slabs(shot.held + 1, n - shot.held - 1, inAir);
        }
      }
      things(inAir, shot.behind);
      if (shot.letters && shot.held >= 0) slabs(shot.held, 1, inAir);
    },
    dispose() {
      gpu.dispose();
    },
  };
}
