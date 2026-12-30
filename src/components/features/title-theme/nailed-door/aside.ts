import { measureBackdrop } from "../kit/hero-dom";
import { heroLogo } from "../kit/surface/measure";
import type { Rect } from "../kit/geometry";

export interface Move {
  /** Where the still's left top corner goes, and how big it is then. */
  left: number;
  top: number;
  scale: number;
}

/** Moves the page's still so that nobody stands under the title; the prop covers what that leaves free. Phones keep the page's own layout. */
export function moveStill(section: HTMLElement, picture: string, where: (hero: { width: number; height: number }, still: Rect, titleRight: number) => Move): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = img.style.transformOrigin = "";
    moved = [];
  };
  const fit = () => {
    undo();
    const box = section.getBoundingClientRect();
    const logo = heroLogo(section)?.getBoundingClientRect();
    const b = measureBackdrop(section, box);
    if (!logo?.width || !b || box.width < 768) return;
    const m = where({ width: box.width, height: box.height }, b.rect, logo.right - box.left);
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(picture));
    for (const img of moved) {
      img.style.transformOrigin = "0 0";
      img.style.transform = `translate(${Math.round(m.left - b.rect.left)}px,${Math.round(m.top - b.rect.top)}px) scale(${m.scale.toFixed(4)})`;
    }
  };
  fit();
  const sizes = new ResizeObserver(fit);
  sizes.observe(section);
  // The pictures may come after the hero has its size.
  const late = [heroLogo(section), ...Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))].filter((i): i is HTMLImageElement => i !== null);
  for (const img of late) img.addEventListener("load", fit);
  return () => {
    sizes.disconnect();
    for (const img of late) img.removeEventListener("load", fit);
    undo();
  };
}
