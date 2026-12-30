/** The four men stand where the title goes on narrower pages: the page's own still moves to the right until they are clear of the paint. */
import { clamp } from "../kit/geometry";
import { backdropPoint, measureBackdrop } from "../kit/hero-dom";

/** Shares of the still: left edge of the white wall, right edge of the men. */
const WALL = 0.188;
const MEN = 0.4;

/** How far, css px. `room`: where the paint ends. */
export function shiftFor(width: number, wall: number, men: number, room: number): number {
  return Math.round(clamp(room - wall, 0, Math.max(0, width - 14 - men)));
}

/** Where the last paint ends, from the title's box. */
export const paintEnd = (left: number, width: number) => left + width * 1.2;

export function shiftStill(layer: HTMLElement, picture: string): () => void {
  const section = layer.closest("section");
  if (!section) return () => undefined;
  const logo = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  let moved: HTMLImageElement | null = null;
  const back = () => {
    if (moved) moved.style.transform = "";
    moved = null;
  };
  const place = () => {
    back();
    const origin = section.getBoundingClientRect();
    const b = measureBackdrop(section, origin);
    const title = logo?.getBoundingClientRect();
    // Phones show the still above the title.
    if (!b || !title || title.width < 40 || origin.width < 768 || !(b.img.currentSrc || b.img.src).includes(picture)) return;
    const room = paintEnd(title.left - origin.left, title.width) + 34;
    const shift = shiftFor(origin.width, backdropPoint(b, WALL, 0).x, backdropPoint(b, MEN, 0).x, room);
    if (!shift) return;
    moved = b.img;
    moved.style.transform = `translateX(${shift}px)`;
  };
  place();
  const watch = new ResizeObserver(place);
  watch.observe(section);
  const imgs = [logo, ...Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))].filter((i) => !!i);
  for (const i of imgs) i.addEventListener("load", place);
  return () => {
    watch.disconnect();
    for (const i of imgs) i.removeEventListener("load", place);
    back();
  };
}
