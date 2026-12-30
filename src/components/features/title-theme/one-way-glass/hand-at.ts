/** Where the visitor's hand is over the hero, also when nothing is pressed: the surface base does not tell a prop that. */
export interface HandAt {
  x: number;
  y: number;
  /** Over the hero now (a finger: for a short while after it was there). */
  here: boolean;
  /** performance.now() of the last move. */
  at: number;
}

/** A finger leaves no pointer behind: after this long the hand is gone, ms. */
export const FINGER_MS = 2400;

/** Follows mouse and finger over the hero that `layer` lies in. Returns how to stop. */
export function watchHand(layer: HTMLElement, hand: HandAt): () => void {
  let box = layer.getBoundingClientRect();
  let read = 0;
  const put = (x: number, y: number) => {
    const now = performance.now();
    if (now - read > 400) {
      box = layer.getBoundingClientRect();
      read = now;
    }
    Object.assign(hand, { x: x - box.left, y: y - box.top, at: now });
    hand.here = hand.x >= 0 && hand.y >= 0 && hand.x <= box.width && hand.y <= box.height;
  };
  const mouse = (e: PointerEvent) => {
    if (e.pointerType !== "touch") put(e.clientX, e.clientY);
  };
  const finger = (e: TouchEvent) => {
    if (e.touches[0]) put(e.touches[0].clientX, e.touches[0].clientY);
  };
  const gone = () => {
    hand.here = false;
  };
  const on: AddEventListenerOptions = { passive: true };
  window.addEventListener("pointermove", mouse, on);
  window.addEventListener("touchstart", finger, on);
  window.addEventListener("touchmove", finger, on);
  document.documentElement.addEventListener("pointerleave", gone, on);
  return () => {
    gone();
    window.removeEventListener("pointermove", mouse);
    window.removeEventListener("touchstart", finger);
    window.removeEventListener("touchmove", finger);
    document.documentElement.removeEventListener("pointerleave", gone);
  };
}
