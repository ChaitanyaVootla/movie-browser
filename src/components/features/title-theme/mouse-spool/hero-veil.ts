/** Reads how the page fades its photograph, so light added to it lies on the picture and not on the page's dark. */
import type { Rect } from "../kit";
import type { Veil } from "./room";

export function measureVeil(section: HTMLElement, picture: Rect | null, phone: boolean): Veil {
  const shown = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0);
  if (phone) {
    const fade = shown(".hero-bottom-fade")?.getBoundingClientRect().height ?? 112;
    return [0, 80, Math.max(0, fade - 80)];
  }
  const left = shown(".hero-left-fade");
  const share = left ? parseFloat(getComputedStyle(left).getPropertyValue("--hero-left-fade-w")) / 100 : 0.35;
  return [(picture?.width ?? 0) * (share || 0.35), shown(".hero-bottom-fade-desktop")?.getBoundingClientRect().height ?? 100, 0];
}
