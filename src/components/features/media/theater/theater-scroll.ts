/**
 * What a switch scrolls in the theater (home Trailers and title-page Videos):
 * the page, only when the stage is partly off screen, and the queue, only as far
 * as the chosen entry needs.
 */

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/** After a switch, bring the stage into view if it is partly off screen (phones). */
export function bringStageIntoView(stage: HTMLElement | null) {
  if (!stage) return;
  const r = stage.getBoundingClientRect();
  // From 768px the navbar (64px) covers the top of the page.
  const top = window.matchMedia("(min-width: 768px)").matches ? 64 : 0;
  if (r.top >= top && r.bottom <= window.innerHeight) return;
  stage.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
}

/**
 * Scroll the list (only the list, never the page) so the item is fully inside
 * it. Not `scrollIntoView`, which would also move the page under the viewer.
 */
export function revealInList(list: HTMLElement, item: HTMLElement) {
  const l = list.getBoundingClientRect();
  const r = item.getBoundingClientRect();
  const margin = 8;
  let left = 0;
  let top = 0;
  if (list.scrollWidth > list.clientWidth) {
    if (r.left < l.left) left = r.left - l.left - margin;
    else if (r.right > l.right) left = r.right - l.right + margin;
  }
  if (list.scrollHeight > list.clientHeight) {
    if (r.top < l.top) top = r.top - l.top - margin;
    else if (r.bottom > l.bottom) top = r.bottom - l.bottom + margin;
  }
  if (left === 0 && top === 0) return;
  list.scrollBy({ left, top, behavior: scrollBehavior() });
}
