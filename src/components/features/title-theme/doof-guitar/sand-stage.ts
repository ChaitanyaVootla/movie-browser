/** The sand's own canvas: it lies on the photograph, under the page's fades, only where the ground is, one of its pixels per pixel of the screen. */
import { createRng, type PictureView } from "../kit";
import { CLOUD_FRAG, CLOUD_VERT } from "./cloud-shaders";
import { MOST_CLOUDS } from "./clouds";
import { type Buffer2, createGpu } from "./gpu";
import { stormNoise, TILE } from "./noise";
import { SIZE } from "./people";
import { airAt, type Air, type Band, SPOTS } from "./sand";
import { AGAIN_FRAG, GRAIN_FRAG, GRAIN_VERT, SAND_FRAG } from "./sand-shaders";

export interface SandShot {
  air: Air;
  time: number;
  blown: number;
  /** Px per second the sand runs now. */
  speed: number;
  /** The clouds that pass, as `writeClouds` puts them (band px), CLOUD_FLOATS long. */
  clouds: Float32Array;
  cloudCount: number;
  /** Draw the sheet of sand anew; without it the last one stays under grains and clouds. */
  sheet: boolean;
  /** The far curtain: x (layer px), strength. */
  curtain: readonly [number, number];
  /** The guitar's fire: layer px, strength, reach. */
  fire: readonly [number, number, number, number];
  flash: number;
}
export interface SandStage {
  readonly el: HTMLCanvasElement;
  readonly ready: boolean;
  readonly lost: boolean;
  readonly band: Band | null;
  /** Lays it over the photograph `img`, which is shown as `view` says; null = nowhere. */
  place: (band: Band | null, img: HTMLImageElement, view: PictureView, dpr: number, phone: boolean) => void;
  draw: (shot: SandShot) => void;
  clear: () => void;
  remove: () => void;
}
const SHEET_UNIT = 0;
const UNIT = { uMask: 1, uSpeck: 2, uNoise: 3 } as const;
const GRAINS = { desk: 8000, phone: 2600 } as const;
const MOST_PIXELS = 2_600_000;
/** The hand that lies on the sand (picture px, radius): dust passes behind it. */
const HAND = [862, 571, 46] as const;
/** How far over the sand line dust may lie before somebody, picture px. */
const KNEE = 112;

/** Single specks: most spots nearly bare, a few full. */
export function speckTile(size: number, seed: number): Uint8ClampedArray {
  const rng = createRng(seed);
  const out = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < out.length; i++) out[i] = 255 * rng() ** 1.8;
  return out;
}

export function createSandStage(mask: { w: number; h: number; data: Uint8ClampedArray }): SandStage | null {
  const el = document.createElement("canvas");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:absolute;pointer-events:none";
  const gpu = createGpu(el);
  if (!gpu) return null;
  const { gl } = gpu;
  gpu.picture({ w: TILE, h: TILE, data: stormNoise() }, UNIT.uNoise, true);
  gpu.picture({ w: 256, h: 256, data: speckTile(256, 41) }, UNIT.uSpeck, true);
  gpu.picture(mask, UNIT.uMask);
  const sand = gpu.program(SAND_FRAG);
  const grain = gpu.program(GRAIN_FRAG, GRAIN_VERT);
  const cloud = gpu.program(CLOUD_FRAG, CLOUD_VERT);
  const again = gpu.program(AGAIN_FRAG);
  const bare = gl.createVertexArray();
  let under: Buffer2 | null = null;
  const now = new Float32Array(12);
  const seeds = { uNow: now };
  let band: Band | null = null;
  let [ratio, count, clean, told, fresh] = [1, 0, true, false, true];
  let pic: readonly [number, number, number, number] = [0, 0, 1, 1];
  const wipe = () => {
    gpu.into(null);
    fresh = true;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  return {
    el,
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    get band() {
      return band;
    },
    place(b, img, view, dpr, phone) {
      band = b;
      if (!b) return el.remove();
      // After the storm's canvas, which lies right on the picture.
      const over = img.nextElementSibling instanceof HTMLCanvasElement && img.nextElementSibling !== el ? img.nextElementSibling : img;
      if (over.nextElementSibling !== el) over.after(el);
      ratio = Math.min(dpr, Math.sqrt(MOST_PIXELS / (b.width * b.height)));
      const [w, h] = [Math.round(b.width * ratio), Math.round(b.height * ratio)];
      if (el.width !== w) el.width = w;
      if (el.height !== h) el.height = h;
      const [w1, h1] = [SIZE.width * view.scale, SIZE.height * view.scale];
      el.style.left = `${b.left - view.x - view.crop[0] * w1}px`;
      el.style.top = `${b.top - view.y - view.crop[1] * h1}px`;
      el.style.width = `${b.width}px`;
      el.style.height = `${b.height}px`;
      pic = [(b.left - view.x) / w1, (b.top - view.y) / h1, 1 / w1, 1 / h1];
      count = phone ? GRAINS.phone : GRAINS.desk;
      clean = told = false;
    },
    draw(s) {
      if (gpu.lost || !band || el.width < 2) return;
      clean = false;
      for (let i = 0; i < SPOTS; i++) now[i] = airAt(s.air, i);
      now[8] = s.blown;
      now[9] = s.time;
      now[10] = s.speed;
      const { left, top, size } = band;
      if (!told) {
        // What only a new layout changes is told once.
        told = true;
        const fixed = { ...UNIT, uBand: [band.width, band.height], uGround: [band.ground, band.deep, size, 1], uPic: pic, uFade: band.fade, uRatio: ratio };
        const hand = [(HAND[0] / SIZE.width - pic[0]) / pic[2], (HAND[1] / SIZE.height - pic[1]) / pic[3], HAND[2] / (pic[2] * SIZE.width), 0];
        sand.use({ ...fixed, uRes: [el.width, el.height] });
        cloud.use({ ...fixed, uHand: hand, uKnee: KNEE / (pic[3] * SIZE.height) });
        grain.use(fixed);
        if (under) gpu.free(under);
        under = gpu.bytes(el.width, el.height);
        gpu.bind(SHEET_UNIT, under.texture);
        again.use({ uSheet: SHEET_UNIT });
        fresh = true;
      }
      const [lx, ly] = [s.fire[0] - left, s.fire[1] - top];
      gl.disable(gl.BLEND);
      if (under && (s.sheet || fresh)) {
        fresh = false;
        gpu.into(under);
        sand.use({ uNow: now, uCurtain: [s.curtain[0] - left, s.curtain[1], Math.min(band.ground - 2, 135 * size)], uLight: [lx, ly, s.fire[2], s.fire[3]], uBolt: s.flash });
        gpu.triangle();
        gpu.into(null);
      }
      again.use({});
      gpu.triangle();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(bare);
      grain.use(seeds);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      if (s.cloudCount > 0) {
        const at = MOST_CLOUDS * 8;
        s.clouds[at] = lx;
        s.clouds[at + 1] = ly;
        s.clouds[at + 2] = s.fire[2];
        s.clouds[at + 3] = s.fire[3];
        s.clouds[at + 4] = s.flash;
        cloud.use({ uCloud: s.clouds });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(s.cloudCount, MOST_CLOUDS));
      }
    },
    clear() {
      if (clean || gpu.lost) return;
      clean = true;
      wipe();
    },
    remove() {
      gpu.dispose();
      el.remove();
    },
  };
}
