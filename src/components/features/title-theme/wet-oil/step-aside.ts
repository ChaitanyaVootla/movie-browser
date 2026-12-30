import { backdropPoint, measureBackdrop } from "../kit/hero-dom";
import { heroLogo } from "../kit/surface/measure";

/**
 * Narrow screens put the still behind the title: this moves it to the right until the point at the share `beside` of it stands
 * `gap` css px beside the title. What it leaves free is covered by the prop. Phones keep the page's own layout.
 */
export function stepAside(section: HTMLElement, picture: string, beside: (width: number) => number, gap: number): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = "";
    moved = [];
  };
  const fit = () => {
    undo();
    const box = section.getBoundingClientRect();
    const logo = heroLogo(section)?.getBoundingClientRect();
    const b = measureBackdrop(section, box);
    if (!logo?.width || !b || box.width < 768) return;
    const shift = Math.round(Math.min(logo.right - box.left + gap, box.width - 90) - backdropPoint(b, beside(box.width), 0.5).x);
    if (shift <= 0) return;
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(picture));
    for (const img of moved) img.style.transform = `translateX(${shift}px)`;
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
