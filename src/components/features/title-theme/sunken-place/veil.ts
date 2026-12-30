/** Reads how the page fades its photograph (the gradients over it and the colours under them), so that the redrawn hero is the same to the eye. */
import type { Rect } from "../kit";

type Rgb = [number, number, number];
export interface Veil {
  /** Widths of the fades, px: from the picture's left edge; up from the hero's foot (the first `solid` of it is full); down from the top. */
  left: number;
  bottom: number;
  solid: number;
  top: number;
  topStrength: number;
  /** The hero's own colour, and the one it ends in at its foot. */
  base: Rgb;
  foot: Rgb;
}

/** Any CSS colour as shares of sRGB. */
function toRgb(css: string): Rgb | null {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx || !css) return null;
  ctx.fillStyle = "#000";
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

export function measureVeil(section: HTMLElement, picture: Rect, phone: boolean): Veil {
  const shown = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0);
  const style = getComputedStyle(section);
  const triplet = style.getPropertyValue("--hero-base-rgb").match(/[\d.]+/g)?.map((n) => Number(n) / 255);
  const base: Rgb = triplet && triplet.length >= 3 ? [triplet[0], triplet[1], triplet[2]] : [0.02, 0.015, 0.01];
  if (phone) {
    const fade = shown(".hero-bottom-fade")?.getBoundingClientRect();
    return { left: 0, bottom: 80, solid: Math.max(0, (fade?.height ?? 112) - 80), top: shown(".hero-top-scrim")?.getBoundingClientRect().height ?? 72, topStrength: 1, base, foot: base };
  }
  const left = shown(".hero-left-fade");
  const share = left ? parseFloat(getComputedStyle(left).getPropertyValue("--hero-left-fade-w")) / 100 : 0.35;
  return { left: picture.width * (share || 0.35), bottom: shown(".hero-bottom-fade-desktop")?.getBoundingClientRect().height ?? 100, solid: 0, top: 64, topStrength: 0.25, base, foot: toRgb(style.getPropertyValue("--background").trim()) ?? base };
}
