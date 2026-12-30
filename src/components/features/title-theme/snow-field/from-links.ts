/**
 * A stroke through the snow may begin on a link or a button of the hero. A click there stays the page's own; a hand that
 * moves off ploughs, and then the link under it is not followed.
 */
import { isInteractiveTarget, listenPassive } from "../kit";

const SLOP = 10;
/** The click that a browser sends after a stroke comes within this time, ms. */
const AFTER_MS = 350;

export function strokesFromLinks(section: HTMLElement, begin: (clientX: number, clientY: number) => boolean, end: () => void): () => void {
  let from: { x: number; y: number } | null = null;
  let stroking = false;
  let strokedAt = -Infinity;
  const up = () => {
    if (stroking) {
      strokedAt = performance.now();
      end();
    }
    from = null;
    stroking = false;
  };
  const unlisten = listenPassive({
    pointerdown: (e) => {
      if (e.isPrimary === false || e.button !== 0 || !isInteractiveTarget(e.target) || !(e.target instanceof Node) || !section.contains(e.target)) return;
      from = { x: e.clientX, y: e.clientY };
    },
    pointermove: (e) => {
      if (from && !stroking && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP) stroking = begin(from.x, from.y);
    },
    pointerup: up,
    pointercancel: up,
    blur: up,
  });
  // The browser would drag the link away as a picture, and mark the texts.
  const hold = (e: Event) => {
    if (from) e.preventDefault();
  };
  const click = (e: MouseEvent) => {
    if (performance.now() - strokedAt > AFTER_MS) return;
    strokedAt = -Infinity;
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
