/** Reads the hero for a surface. `readScene` reads layout: only from runProp's `place`. */
import { clamp, type Point, type Rect } from "../geometry";
import { backdropPoint, measureBackdrop, relRect } from "../hero-dom";
import type { LogoLedge } from "../ledge";

export const heroContent = (section: HTMLElement): HTMLElement | null => section.querySelector("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;
export const heroLogo = (section: HTMLElement): HTMLImageElement | null => section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");

export interface SurfaceScene {
  width: number;
  height: number;
  phone: boolean;
  /** The letters (or, without a logo picture, the box of the title). */
  ink: Rect;
  /** Texts and buttons under the title, line by line. */
  texts: Rect[];
  /** The whole still on the layer, also the parts the page crops. */
  still: Rect;
  /** Outline of the people, layer space. */
  people: Point[];
  /** From the hero's text column to the layer. */
  corner: Point;
}

/** The rows under the title: badges and buttons as wide as what is in them, running text line by line. */
function textsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const out: Rect[] = [];
  for (const child of Array.from(heroContent(section)?.firstElementChild?.children ?? [])) {
    if ((logo && child.contains(logo)) || child.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true']")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      if (quote) range.selectNodeContents(quote);
      const parts = quote ? Array.from(range.getClientRects()) : Array.from(row.children.length ? row.children : [row], (c) => c.getBoundingClientRect());
      for (const r of parts) if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
    }
  }
  return out;
}

const quarter = (v: number) => Math.round(v * 4) / 4;
const tidy = (r: Rect): Rect => ({ left: quarter(r.left), top: quarter(r.top), width: quarter(r.width), height: quarter(r.height) });

/** Null when the hero shows another still than `picture` (part of its file name), or no title. */
export function readScene(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, picture: string, people: readonly (readonly [number, number])[]): { scene: SurfaceScene; img: HTMLImageElement } | null {
  const b = measureBackdrop(section, origin);
  const home = heroContent(section)?.getBoundingClientRect();
  if (!b || !home || !ledge.ink || ledge.ink.width < 40 || !(b.img.currentSrc || b.img.src).includes(picture)) return null;
  const at = (u: number, v: number): Point => {
    const p = backdropPoint(b, u, v);
    return { x: quarter(p.x), y: quarter(p.y) };
  };
  const [a, z] = [at(0, 0), at(1, 1)];
  return {
    img: b.img,
    scene: {
      width: origin.width, height: origin.height, phone: ledge.phone,
      ink: tidy(ledge.ink),
      texts: textsOf(section, origin).filter((r) => r.top < ledge.height).map(tidy),
      still: { left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y },
      people: people.map(([u, v]) => at(u, v)),
      corner: { x: quarter(origin.left - home.left), y: quarter(origin.top - home.top) },
    },
  };
}

/** The image as the graphics card wants it, decoded and made smaller off the main thread. */
export const bitmapOf = (image: HTMLImageElement, most: number, premultiply: boolean): Promise<ImageBitmap | null> =>
  createImageBitmap(image, { resizeWidth: Math.min(most, image.naturalWidth), resizeQuality: "high", premultiplyAlpha: premultiply ? "premultiply" : "none" }).catch(() => null);

export interface Light {
  /** Where the light comes from in the still, shares. */
  from: Point;
  /** Its colour, linear, the strongest part 1. */
  color: readonly [number, number, number];
}

/** The brightest part of the still is its light. */
export function lightOf(still: ImageBitmap | null): Light {
  const [w, h] = [32, 18];
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const sum = [0, 0, 0, 0, 0, 1e-6];
  if (still && ctx) {
    ctx.drawImage(still, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) {
      const [r, g, b] = [0, 1, 2].map((k) => (px[i * 4 + k] / 255) ** 2.2);
      const much = (0.3 * r + 0.6 * g + 0.1 * b) ** 2;
      [((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / h, r, g, b, 1].forEach((v, k) => (sum[k] += v * much));
    }
  }
  const [x, y, r, g, b] = sum.map((v) => v / sum[5]);
  const top = Math.max(r, g, b, 1e-4);
  return { from: { x, y }, color: [r / top, g / top, b / top] };
}

/** Which way the light comes to the title: right, down, towards us. Never from below, that looks wrong on everything. */
export function sunOf(s: SurfaceScene, light: Light): readonly [number, number, number] {
  const dx = s.still.left + light.from.x * s.still.width - s.ink.left - s.ink.width / 2;
  const dy = s.still.top + light.from.y * s.still.height - s.ink.top - s.ink.height / 2;
  const long = Math.hypot(dx, dy) || 1;
  const [x, y, z] = [clamp(dx / long, -0.85, 0.85), Math.min(-0.45, dy / long), 0.95];
  const n = Math.hypot(x, y, z);
  return [x / n, y / n, z / n];
}
