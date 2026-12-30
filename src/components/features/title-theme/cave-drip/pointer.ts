/** Where the mouse is over the hero (css px from its corner). The surface tells a play about strokes and clicks only. */
export const pointer = { x: 0, y: 0, here: false, moves: 0 };

export function watchPointer(section: HTMLElement): () => void {
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const box = section.getBoundingClientRect();
    Object.assign(pointer, { x: e.clientX - box.left, y: e.clientY - box.top, here: true });
    pointer.moves++;
  };
  const leave = () => {
    pointer.here = false;
    pointer.moves++;
  };
  section.addEventListener("pointermove", move, { passive: true });
  section.addEventListener("pointerleave", leave, { passive: true });
  return () => {
    section.removeEventListener("pointermove", move);
    section.removeEventListener("pointerleave", leave);
    pointer.here = false;
  };
}
