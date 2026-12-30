/**
 * A canvas that IS the hero's photograph: it lies exactly on the backdrop <img>, under the page's own
 * fades, at every width, so parts of the picture can move, burn or fall. Knows nothing of one title:
 * shapes are polygons in the picture's own pixels (pass its size).
 *
 *   place():  const p = viewPicture(section, origin, "c6OLX...", size);  canvas.follow(p.img)
 *   paint():  canvas.resize(p.view, size, dpr, 1280 * 720)
 *   once:     const px = readPixels(await loadReadableCopy(p.img), w, h)
 *             const mask = rasterMask(w, h, size, [{ shapes: panes, invert: true }, { shapes: roof }])
 *   frame():  const [tx, ty] = tilt.step(dt, clock, pointer)   // -1..1, eased: multiply by each layer's reach
 *   input:    const at = toPicture(p.view, x, y)               // hit tests in picture pixels
 */
import { canvasSize } from "./canvas";
import type { Point } from "./geometry";
import { backdropPoint, measureBackdrop } from "./hero-dom";

export interface PictureSize {
  width: number;
  height: number;
}

export interface PictureView {
  /** The picture's top-left on the layer and its scale (css px per picture px). */
  x: number;
  y: number;
  scale: number;
  /** The part of the picture the <img> shows, in shares: left, top, right, bottom. */
  crop: [number, number, number, number];
}

/** Where the picture is on the layer now; null when the hero shows another one. Reads layout: call it from `place`. */
export function viewPicture(section: ParentNode, origin: DOMRect, name: string, size: PictureSize): { img: HTMLImageElement; view: PictureView } | null {
  const b = measureBackdrop(section, origin);
  if (!b || !(b.img.currentSrc || b.img.src).includes(name)) return null;
  const a = backdropPoint(b, 0, 0);
  const z = backdropPoint(b, 1, 1);
  const [w, h] = [z.x - a.x, z.y - a.y];
  const { left, top, width, height } = b.rect;
  return { img: b.img, view: { x: a.x, y: a.y, scale: w / size.width, crop: [(left - a.x) / w, (top - a.y) / h, (left + width - a.x) / w, (top + height - a.y) / h] } };
}

export const toPicture = (v: PictureView, x: number, y: number): Point => ({ x: (x - v.x) / v.scale, y: (y - v.y) / v.scale });
export const fromPicture = (v: PictureView, x: number, y: number): Point => ({ x: v.x + x * v.scale, y: v.y + y * v.scale });

export interface PictureCanvas {
  el: HTMLCanvasElement;
  /** Moves the canvas right behind this <img> (desktop and phone have their own). */
  follow: (img: HTMLImageElement) => void;
  /** Backing store for the shown part, at most `maxPixels`. Returns false when nothing changed. */
  resize: (view: PictureView, size: PictureSize, dpr: number, maxPixels: number) => boolean;
  show: (fadeMs: number) => void;
  /** Leaves the photograph as it was. */
  remove: () => void;
}

export function createPictureCanvas(): PictureCanvas {
  const el = document.createElement("canvas");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0";
  return {
    el,
    follow: (img) => {
      if (img.nextElementSibling !== el) img.after(el);
    },
    resize: (view, size, dpr, maxPixels) => {
      const [u0, v0, u1, v1] = view.crop;
      const s = canvasSize((u1 - u0) * size.width * view.scale, (v1 - v0) * size.height * view.scale, dpr, maxPixels);
      if (el.width === s.width && el.height === s.height) return false;
      el.width = s.width;
      el.height = s.height;
      return true;
    },
    show: (fadeMs) => {
      el.style.opacity = "1";
      if (fadeMs > 0) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fadeMs, easing: "ease-out" });
    },
    remove: () => el.remove(),
  };
}

const context = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
};

/** The picture's pixels at a working size; null when the copy cannot be read. */
export function readPixels(image: HTMLImageElement, w: number, h: number): Uint8ClampedArray | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  try {
    ctx.drawImage(image, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  } catch (error: unknown) {
    void error;
    return null;
  }
}

export type Shape = readonly (readonly [number, number])[];
export interface MaskChannel {
  shapes: readonly Shape[];
  /** The shapes are holes in a full channel. */
  invert?: boolean;
}

/** Up to four antialiased masks in one RGBA picture (r, g, b, a; a missing channel is 0). */
export function rasterMask(w: number, h: number, size: PictureSize, channels: readonly MaskChannel[]): Uint8ClampedArray | null {
  const ctx = context(w, h);
  if (!ctx) return null;
  const out = new Uint8ClampedArray(w * h * 4);
  channels.slice(0, 4).forEach((channel, k) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = channel.invert ? "#fff" : "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(w / size.width, 0, 0, h / size.height, 0, 0);
    ctx.fillStyle = channel.invert ? "#000" : "#fff";
    for (const shape of channel.shapes) {
      ctx.beginPath();
      shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    }
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = k, j = 0; j < px.length; i += 4, j += 4) out[i] = px[j];
  });
  return out;
}

export interface Tilt {
  /** The eased tilt, -1..1 on both axes; without a pointer it sways a little. `now` in seconds. */
  step: (dt: number, now: number, towards: Point | null) => readonly [number, number];
  /** Still on its way to the pointer. */
  readonly moving: boolean;
}

const unit = (v: number) => Math.max(-1, Math.min(1, v));

export function createTilt({ sway = 0.3, speed = 5 }: { sway?: number; speed?: number } = {}): Tilt {
  let x = 0;
  let y = 0;
  let moving = false;
  return {
    step: (dt, now, to) => {
      const [gx, gy] = to ? [unit(to.x), unit(to.y)] : [sway * Math.sin(now * 0.42), sway * 0.6 * Math.sin(now * 0.31 + 1)];
      const k = 1 - Math.exp(-dt * (to ? speed : 1.2));
      x += (gx - x) * k;
      y += (gy - y) * k;
      moving = to !== null && Math.abs(gx - x) + Math.abs(gy - y) > 0.02;
      return [x, y];
    },
    get moving() {
      return moving;
    },
  };
}
