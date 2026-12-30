/** Reads how the page fades its photograph, so that light added to it lies on the picture and not on the page's dark (after beast-case/hero-veil). */
import type { Rect } from "../kit";
import type { Veil } from "./layout";

/** A phone's words begin this far up over the picture (`-mt-8`). */
const OVERLAP = 32;

export function measureVeil(section: HTMLElement, picture: Rect, shown: Rect, phone: boolean): Veil {
  const visible = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0);
  const below = picture.top + picture.height - shown.top - shown.height;
  if (phone) return { left: 1, bottom: (visible(".hero-bottom-fade")?.getBoundingClientRect().height ?? 112) - OVERLAP, lift: below + OVERLAP };
  const left = visible(".hero-left-fade");
  const share = left ? parseFloat(getComputedStyle(left).getPropertyValue("--hero-left-fade-w")) / 100 : 0.35;
  return { left: picture.width * (share || 0.35), bottom: visible(".hero-bottom-fade-desktop")?.getBoundingClientRect().height ?? 100, lift: below };
}
