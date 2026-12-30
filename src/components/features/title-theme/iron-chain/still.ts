/** A canvas exactly on the hero's photograph, under the page's own fades: shown only while the picture answers. */
import { backdropPoint, canvasSize, loadReadableCopy, measureBackdrop } from "../kit";
import { createGpu, pictureTexture, type Gpu, type Program } from "./gpu";
import { FULL_VERT, STILL_FRAG } from "./shaders";
import type { View } from "./view";

export interface StillBox {
  img: HTMLImageElement;
  /** The whole picture's box, layer px. */
  box: [number, number, number, number];
  /** The part its <img> shows: left, top, right, bottom in shares. */
  crop: [number, number, number, number];
}
export function measureStill(section: ParentNode, origin: DOMRect): StillBox | null {
  const b = measureBackdrop(section, origin);
  if (!b) return null;
  const a = backdropPoint(b, 0, 0);
  const z = backdropPoint(b, 1, 1);
  const [w, h] = [z.x - a.x, z.y - a.y];
  const { left, top, width, height } = b.rect;
  return { img: b.img, box: [a.x, a.y, w, h], crop: [(left - a.x) / w, (top - a.y) / h, (left + width - a.x) / w, (top + height - a.y) / h] };
}

/** The right end of the lines of text under the title (the tagline), layer px; 0 without one. */
export function linesEnd(section: ParentNode, origin: DOMRect, below: number, width: number): number {
  let end = 0;
  for (const el of Array.from(section.querySelectorAll("blockquote, p"))) {
    if (el.closest("[aria-hidden='true'], [data-title-stage]")) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    for (const r of Array.from(range.getClientRects())) {
      const left = r.left - origin.left;
      if (r.width > 2 && r.top - origin.top > below - 4 && left < width * 0.45) end = Math.max(end, left + r.width);
    }
  }
  return end;
}

export interface Mood {
  /** 0..1: the chain is straining, the sky closes in. */
  strain: number;
  /** 0..1.4: the sky flares behind the two men. */
  flare: number;
  /** The shot at the muzzle (picture shares) and how bright. */
  muzzle: readonly [number, number, number];
  gust: readonly [number, number, number, number];
}
export interface StillCanvas {
  /** Follows the <img> on show and loads its pixels once; `got` hands them on. */
  follow: (s: StillBox, dpr: number, got: (image: HTMLImageElement) => void) => void;
  draw: (view: View, crop: readonly [number, number, number, number], mood: Mood, time: number) => void;
  /** One draw that nobody sees, so the first shot does not wait for the driver. True when nothing is left to do. */
  warm: (view: View, crop: readonly [number, number, number, number]) => boolean;
  hide: () => void;
  dispose: () => void;
}

/** `live` false (reduced motion): the picture never answers, only its pixels are loaded for the iron. */
export function createStillCanvas(live: boolean): StillCanvas {
  const el = document.createElement("canvas");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0";
  let gpu: Gpu | null = null;
  let program: Program | null = null;
  let src = "";
  let texture: WebGLTexture | null = null;
  let shown = false;
  let gone = false;
  let warmed = false;
  const show = (on: boolean) => {
    if (on !== shown) el.style.opacity = on ? "1" : "0";
    shown = on;
  };
  const render = (view: View, crop: readonly [number, number, number, number], mood: Mood, time: number): boolean => {
    if (!gpu || !program?.ready || !texture) return false;
    const { gl } = gpu;
    gl.viewport(0, 0, el.width, el.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    program.use({ uPhoto: 0, uStill: view.still, uCrest: view.crest, uMen: view.men, uGust: mood.gust, uCrop: crop, uMood: [mood.strain, mood.flare], uMuzzle: [...mood.muzzle, 0], uTime: time });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    warmed = true;
    return true;
  };
  return {
    follow({ img, box, crop }, dpr, got) {
      if (img.nextElementSibling !== el) img.after(el);
      const s = canvasSize((crop[2] - crop[0]) * box[2], (crop[3] - crop[1]) * box[3], Math.min(dpr, 1.5), 1_000_000);
      if (el.width !== s.width || el.height !== s.height) [el.width, el.height] = [s.width, s.height];
      if (!program && live) {
        // Made only now, at its right size: resizing a new context blocks the page.
        gpu = createGpu(el, { alpha: false, antialias: false, depth: false });
        program = gpu?.program(FULL_VERT, STILL_FRAG) ?? null;
        program?.start();
      }
      const now = img.currentSrc || img.src;
      if (!now || now === src) return;
      src = now;
      void loadReadableCopy(img, "chain").then((copy) => {
        if (gone || !copy || src !== now) return;
        got(copy);
        if (!gpu || gpu.lost) return;
        if (texture) gpu.gl.deleteTexture(texture);
        texture = pictureTexture(gpu.gl, copy, false);
      });
    },
    draw(view, crop, mood, time) {
      if (render(view, crop, mood, time)) show(true);
    },
    warm(view, crop) {
      if (warmed || !gpu || !program || !texture) return true;
      return render(view, crop, { strain: 0, flare: 0, muzzle: [0, 0, 0], gust: [0, 0, 0, 0] }, 0) || gpu.lost;
    },
    hide: () => show(false),
    dispose() {
      gone = true;
      gpu?.dispose();
      el.remove();
    },
  };
}
