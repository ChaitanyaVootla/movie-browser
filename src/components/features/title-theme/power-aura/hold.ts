/** Press and hold, which the shared surface does not know: how long the hand has been down, and where. One hero a page, so one of these. */
export interface Hold {
  down: boolean;
  x: number;
  y: number;
  /** performance.now() when it went down. */
  since: number;
}

export const HOLD: Hold = { down: false, x: 0, y: 0, since: 0 };

/** Listens on the hero of `layer`; returns the cleanup. */
export function watchHold(layer: HTMLElement): () => void {
  const section = layer.closest("section");
  if (!section) return () => undefined;
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.target instanceof Element && e.target.closest("a, button")) return;
    const r = layer.getBoundingClientRect();
    [HOLD.down, HOLD.x, HOLD.y, HOLD.since] = [true, e.clientX - r.left, e.clientY - r.top, performance.now()];
    // A hand that lies still sends nothing more: one move wakes the surface.
    section.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerType: "mouse", pointerId: -7 }));
  };
  const up = () => {
    HOLD.down = false;
  };
  section.addEventListener("pointerdown", down, { passive: true });
  const ends = ["pointerup", "pointercancel", "blur"] as const;
  for (const end of ends) window.addEventListener(end, up, { passive: true });
  return () => {
    up();
    section.removeEventListener("pointerdown", down);
    for (const end of ends) window.removeEventListener(end, up);
  };
}
