/** Reads how the page fades its photograph (the two gradients over it and the colour under them), so the redrawn picture fits the real one. */
import type { Rect } from "../kit";
import type { Veil } from "./room";

export function measureVeil(section: HTMLElement, still: Rect | null, phone: boolean): Veil {
  const shown = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0);
  const triplet = getComputedStyle(section).getPropertyValue("--hero-base-rgb").match(/[\d.]+/g)?.map((n) => Number(n) / 255);
  const base: Veil["base"] = triplet && triplet.length >= 3 ? [triplet[0], triplet[1], triplet[2]] : [0.04, 0.03, 0.02];
  if (phone) {
    const fade = shown(".hero-bottom-fade")?.getBoundingClientRect().height ?? 112;
    return { left: 0, bottom: 80, solid: Math.max(0, fade - 80), top: 72, base };
  }
  const left = shown(".hero-left-fade");
  const share = left ? parseFloat(getComputedStyle(left).getPropertyValue("--hero-left-fade-w")) / 100 : 0.35;
  return { left: (still?.width ?? 0) * (share || 0.35), bottom: shown(".hero-bottom-fade-desktop")?.getBoundingClientRect().height ?? 100, solid: 0, top: 64, base };
}
