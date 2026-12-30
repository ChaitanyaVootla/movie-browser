/**
 * Strokes that begin on a link or a button of the hero. The kit leaves those presses to the page; here
 * the page keeps its clicks, but a hand that moves off through the ratings still cuts.
 */
import { isInteractiveTarget, listenPassive } from "../kit";

export interface Strokes {
  begin: (clientX: number, clientY: number, now: number) => void;
  move: (clientX: number, clientY: number, now: number) => void;
  /** True when it was a stroke: a link under it is not followed then. */
  end: () => boolean;
}

export function listenOnControls(section: HTMLElement, strokes: Strokes): () => void {
  let held = false;
  let stroked = 0;
  const begin = (x: number, y: number, target: EventTarget | null) => {
    if (held || !isInteractiveTarget(target) || !section.contains(target as Node)) return;
    held = true;
    strokes.begin(x, y, performance.now());
  };
  const end = () => {
    if (!held) return;
    held = false;
    if (strokes.end()) stroked = performance.now();
  };
  const unlisten = listenPassive({
    pointerdown: (e) => {
      if (e.isPrimary !== false && e.button === 0) begin(e.clientX, e.clientY, e.target);
    },
    pointermove: (e) => {
      if (held && e.pointerType !== "touch") strokes.move(e.clientX, e.clientY, performance.now());
    },
    touchmove: (e) => {
      if (held && e.touches[0]) strokes.move(e.touches[0].clientX, e.touches[0].clientY, performance.now());
    },
    pointerup: end,
    pointercancel: end,
    blur: end,
  });
  // The browser would drag the link away as a picture, and mark the texts.
  const hold = (e: Event) => {
    if (held) e.preventDefault();
  };
  const click = (e: MouseEvent) => {
    if (performance.now() - stroked > 350 || !(e.target instanceof Element) || !e.target.closest("a")) return;
    e.preventDefault();
    e.stopPropagation();
  };
  section.addEventListener("dragstart", hold);
  section.addEventListener("selectstart", hold);
  section.addEventListener("click", click, true);
  return () => {
    unlisten();
    section.removeEventListener("dragstart", hold);
    section.removeEventListener("selectstart", hold);
    section.removeEventListener("click", click, true);
  };
}
