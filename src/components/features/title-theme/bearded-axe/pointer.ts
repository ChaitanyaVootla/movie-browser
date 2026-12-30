/** Where the pointer is over the hero, also when it only looks, and whether it holds on. */
export interface Pointer {
  x: number;
  y: number;
  /** When it last moved, performance.now(). */
  at: number;
  down: boolean;
}

export function watchPointer(layer: HTMLElement): [pointer: Pointer, stop: () => void] {
  const pointer: Pointer = { x: -1e4, y: -1e4, at: -1e6, down: false };
  // Where the layer is: read again only after the page moved, never for every event.
  let corner: DOMRect | null = null;
  const moved = () => {
    corner = null;
  };
  const move = (e: PointerEvent) => {
    corner ??= layer.getBoundingClientRect();
    pointer.x = e.clientX - corner.left;
    pointer.y = e.clientY - corner.top;
    pointer.at = performance.now();
    pointer.down = e.type === "pointerdown" || (e.type === "pointermove" && e.buttons > 0);
  };
  const kinds = ["pointermove", "pointerdown", "pointerup", "pointercancel"] as const;
  const moves = ["scroll", "resize", "load"] as const;
  for (const k of kinds) window.addEventListener(k, move, { passive: true });
  for (const k of moves) window.addEventListener(k, moved, { passive: true });
  return [pointer, () => {
    for (const k of kinds) window.removeEventListener(k, move);
    for (const k of moves) window.removeEventListener(k, moved);
  }];
}
