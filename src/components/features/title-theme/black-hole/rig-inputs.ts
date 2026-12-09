/**
 * Reads the visitor for the camera rig: the mouse over the hero, a held press
 * ("falling in"), a horizontal finger drag, and the phone's tilt. Every
 * listener is on `window` and passive: the black hole's layer is
 * `pointer-events: none`, and nothing here ever blocks a click or a scroll.
 *
 * - Mouse / pen: position over the hero (relative to the hole) orbits the
 *   camera. Holding the primary button down on empty hero space for a moment
 *   falls in; letting go eases back out. Presses on links, buttons, media and
 *   form fields are ignored, so they keep working exactly as before.
 * - Touch: only a mostly horizontal drag that starts on the hero turns the
 *   camera (a vertical one is a scroll, which the rig reads from scrollY).
 *   No long press on touch: it would fight text selection and image menus.
 * - Phone tilt: `deviceorientation` where it arrives without a permission
 *   prompt (Android). iOS asks first, so there it is simply never heard.
 */

import { dragAzimuth, tiltOffsets, type TiltState } from "./camera-rig";

const HOLD_MS = 220;
const INTERACTIVE = "a, button, input, textarea, select, label, summary, video, iframe, [role='button'], [contenteditable]";

export interface RigInputs {
  /**
   * Pointer offset from the hole, -1..1 from the hole to the hero's visible
   * edge on each side; null when not over the hero.
   */
  pointer: { x: number; y: number } | null;
  falling: boolean;
  /** Azimuth from a finger drag plus the phone tilt, degrees. */
  extraAzimuth: number;
  extraElevation: number;
  /** Call once per frame: folds the latest tilt reading in over dt seconds. */
  update(dt: number): void;
  /** True once the visitor has done anything the rig reacts to. */
  touched: boolean;
  dispose(): void;
}

export function attachRigInputs(opts: {
  hero: Element;
  /** The hole's centre on screen (client px). */
  holeCenter: () => { x: number; y: number };
  orbit: number;
}): RigInputs {
  const { hero, holeCenter, orbit } = opts;
  let holdTimer = 0;
  let touchStart: { x: number; y: number; id: number } | null = null;
  let horizontal = false;
  let dragAz = 0;
  let tiltReading: { beta: number; gamma: number } | null = null;
  const tilt: TiltState = { base: null };
  let tiltAz = 0;
  let tiltEl = 0;

  const state: RigInputs = {
    pointer: null,
    falling: false,
    extraAzimuth: 0,
    extraElevation: 0,
    touched: false,
    update(dt: number) {
      if (tiltReading) {
        const o = tiltOffsets(tilt, tiltReading.beta, tiltReading.gamma, dt);
        tiltAz = orbit > 0 ? o.azimuth * (orbit / 55) : 0;
        tiltEl = o.elevation;
      }
      state.extraAzimuth = dragAz + tiltAz;
      state.extraElevation = tiltEl;
    },
    dispose() {
      window.clearTimeout(holdTimer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onBlur);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("deviceorientation", onTilt);
    },
  };

  const heroRect = () => hero.getBoundingClientRect();
  const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

  function onMove(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    const r = heroRect();
    if (!inside(r, e.clientX, e.clientY)) {
      state.pointer = null;
      return;
    }
    const c = holeCenter();
    // Each side is scaled by the room on that side, so the hole (off to the
    // left on desktop) gets the full swing both ways.
    const dx = e.clientX - c.x;
    const dy = e.clientY - c.y;
    const room = (d: number, lo: number, hi: number) => Math.max(80, d > 0 ? hi : lo);
    const sx = room(dx, c.x - r.left, r.right - c.x);
    const sy = room(dy, c.y - Math.max(r.top, 0), Math.min(r.bottom, window.innerHeight) - c.y);
    state.pointer = { x: dx / sx, y: dy / sy };
    state.touched = true;
  }

  function release() {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    state.falling = false;
  }

  function onDown(e: PointerEvent) {
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (!inside(heroRect(), e.clientX, e.clientY)) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      state.falling = true;
      state.touched = true;
    }, HOLD_MS);
  }
  const onUp = () => release();
  const onBlur = () => {
    release();
    state.pointer = null;
  };
  const onLeave = () => {
    state.pointer = null;
  };

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    if (e.touches.length !== 1 || !t || !inside(heroRect(), t.clientX, t.clientY)) {
      touchStart = null;
      return;
    }
    touchStart = { x: t.clientX, y: t.clientY, id: t.identifier };
    horizontal = false;
  }
  function onTouchMove(e: TouchEvent) {
    if (!touchStart) return;
    const t = [...e.touches].find((x) => x.identifier === touchStart?.id);
    if (!t) return;
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    if (!horizontal) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        touchStart = null; // a scroll: leave it to the page
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) horizontal = true;
    }
    if (horizontal) {
      dragAz = dragAzimuth(dx, window.innerWidth, orbit);
      state.touched = true;
    }
  }
  function onTouchEnd() {
    touchStart = null;
    horizontal = false;
    dragAz = 0; // the spring carries the camera home
  }

  function onTilt(e: DeviceOrientationEvent) {
    if (e.beta === null || e.gamma === null) return;
    tiltReading = { beta: e.beta, gamma: e.gamma };
  }

  const passive = { passive: true } as const;
  window.addEventListener("pointermove", onMove, passive);
  window.addEventListener("pointerdown", onDown, passive);
  window.addEventListener("pointerup", onUp, passive);
  window.addEventListener("pointercancel", onUp, passive);
  window.addEventListener("blur", onBlur);
  document.documentElement.addEventListener("mouseleave", onLeave);
  window.addEventListener("touchstart", onTouchStart, passive);
  window.addEventListener("touchmove", onTouchMove, passive);
  window.addEventListener("touchend", onTouchEnd, passive);
  window.addEventListener("touchcancel", onTouchEnd, passive);
  window.addEventListener("deviceorientation", onTilt, passive);
  return state;
}
