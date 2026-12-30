/**
 * Brings the browser's events to one `Hand` at a time. Strokes may begin anywhere on the hero, also on its links and
 * buttons; those keep their clicks, unless the hand moved off across the surface.
 */
import type { Point } from "../geometry";
import { Hand, type StrokeStep } from "./hand";

/** The click a browser sends after a stroke comes within this time, ms. */
const AFTER_MS = 350;

export interface Controls {
  /** A stroke is being drawn. */
  stroking(): boolean;
  /** The click that comes now belongs to a stroke. */
  justStroked(): boolean;
  dispose(): void;
}

export function listenToHand(section: HTMLElement, layer: HTMLElement, enabled: () => boolean, stroke: (steps: StrokeStep[]) => void): Controls {
  let hand: Hand | null = null;
  let corner: Point = { x: 0, y: 0 };
  let pointer = -1;
  let strokedAt = -Infinity;

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || !enabled()) return;
    const r = layer.getBoundingClientRect();
    corner = { x: r.left, y: r.top };
    pointer = e.pointerId;
    // The next click is this press's own.
    strokedAt = -Infinity;
    hand = new Hand({ x: e.clientX - r.left, y: e.clientY - r.top }, e.timeStamp, e.pointerType === "touch");
  };
  const move = (e: PointerEvent) => {
    if (!hand || e.pointerId !== pointer) return;
    const steps = hand.move(e.clientX - corner.x, e.clientY - corner.y, e.timeStamp);
    if (steps.length) stroke(steps);
  };
  const up = (e: PointerEvent) => {
    if (!hand || e.pointerId !== pointer) return;
    // A cancelled one has no place of its own (0, 0 on some phones).
    const steps = e.type === "pointerup" ? hand.end(e.clientX - corner.x, e.clientY - corner.y, e.timeStamp) : [];
    if (hand.mode === "stroke") strokedAt = performance.now();
    hand = null;
    if (steps.length) stroke(steps);
  };
  const drop = () => {
    hand = null;
  };
  /** The browser would drag the link away as a picture, or mark the texts. */
  const hold = (e: Event) => {
    if (hand) e.preventDefault();
  };
  const justStroked = () => performance.now() - strokedAt < AFTER_MS;
  const click = (e: MouseEvent) => {
    if (!justStroked() || !(e.target instanceof Element) || !e.target.closest("a, button")) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const touchAction = section.style.touchAction;
  section.style.touchAction = "pan-y pinch-zoom";
  section.addEventListener("pointerdown", down, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up, { passive: true });
  window.addEventListener("pointercancel", up, { passive: true });
  window.addEventListener("blur", drop);
  section.addEventListener("dragstart", hold);
  section.addEventListener("selectstart", hold);
  section.addEventListener("click", click, true);
  return {
    stroking: () => hand?.mode === "stroke",
    justStroked,
    dispose: () => {
      section.style.touchAction = touchAction;
      section.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", drop);
      section.removeEventListener("dragstart", hold);
      section.removeEventListener("selectstart", hold);
      section.removeEventListener("click", click, true);
    },
  };
}
