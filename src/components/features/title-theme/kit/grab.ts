/**
 * Playing with a prop: the hand cursor over it, and press / drag / throw. The layer stays
 * `pointer-events: none`, so this listens on `window`; only while the prop is held it also stops
 * the page's own text selection and image dragging. A finger that scrolls lets go at once
 * (`pointercancel`), so a prop never holds up the page.
 */
import type { Point } from "./geometry";
import { isInteractiveTarget } from "./hero-dom";
import { listenPassive } from "./input";

/** Movement under this is still a click, over it the click after the release is swallowed. */
export const DRAG_SLOP_PX = 6;
/** A click this soon after a real drag belongs to the drag. */
const AFTER_DRAG_MS = 350;

export type PropCursor = "pointer" | "grab" | "crosshair" | "zoom-in" | "ew-resize" | "ns-resize";

export interface GrabOptions {
  /** The hero section: its cursor changes. */
  surface: HTMLElement;
  /** Whether the prop is there and running. */
  enabled: () => boolean;
  /** Client coordinates to the prop's space. */
  toLocal: (clientX: number, clientY: number) => Point;
  /** What the hand looks like here; null = the page's own cursor. */
  cursor?: (x: number, y: number) => PropCursor | null;
  /** Pressed here: true = the prop takes it and is held until release. */
  press?: (x: number, y: number) => boolean | void;
  release?: () => void;
}

export interface Grab {
  held: () => boolean;
  /** Feed every move (client coordinates) so the cursor and the drag distance follow. */
  moved: (clientX: number, clientY: number, target: EventTarget | null) => void;
  /** True once for the click that ends a drag: ignore it. */
  swallowsClick: (now: number) => boolean;
  dispose: () => void;
}

export function createGrab(o: GrabOptions): Grab {
  let from: Point | null = null;
  let far = false;
  let droppedAt = -Infinity;
  let shown = "";

  // Sideways drags reach the prop, up and down still scrolls the page (a sideways list inside the hero keeps its own scrolling).
  if (o.press) o.surface.style.touchAction = "pan-y pinch-zoom";

  const show = (cursor: string) => {
    if (cursor === shown) return;
    shown = cursor;
    o.surface.style.cursor = cursor;
  };
  const hold = (e: Event) => {
    if (from) e.preventDefault();
  };
  const down = (clientX: number, clientY: number, target: EventTarget | null) => {
    if (from || !o.press || !o.enabled() || isInteractiveTarget(target)) return;
    const p = o.toLocal(clientX, clientY);
    if (!o.press(p.x, p.y)) return;
    from = { x: clientX, y: clientY };
    far = false;
    if (o.cursor) show("grabbing");
  };
  const up = () => {
    if (!from) return;
    from = null;
    if (far) droppedAt = performance.now();
    show("");
    o.release?.();
  };

  const unlisten = listenPassive({
    pointerdown: (e) => {
      if (e.isPrimary !== false && e.button === 0) down(e.clientX, e.clientY, e.target);
    },
    pointerup: up,
    pointercancel: up,
    blur: up,
  });
  window.addEventListener("selectstart", hold);
  window.addEventListener("dragstart", hold);

  return {
    held: () => from !== null,
    moved: (clientX, clientY, target) => {
      if (from) {
        if (Math.hypot(clientX - from.x, clientY - from.y) > DRAG_SLOP_PX) far = true;
        return;
      }
      if (!o.cursor) return;
      const p = o.toLocal(clientX, clientY);
      show(o.enabled() && !isInteractiveTarget(target) ? (o.cursor(p.x, p.y) ?? "") : "");
    },
    swallowsClick: (now) => {
      const mine = now - droppedAt < AFTER_DRAG_MS;
      droppedAt = -Infinity;
      return mine;
    },
    dispose: () => {
      unlisten();
      window.removeEventListener("selectstart", hold);
      window.removeEventListener("dragstart", hold);
      show("");
      if (o.press) o.surface.style.touchAction = "";
    },
  };
}
