/**
 * The gadget's countdown and the flash at zero. Pure: a state and a step.
 *
 * idle -> counting (the clock runs from COUNT to zero, one tick a second, the
 * lamp blinking on each) -> flash (white, held, then blooming away) -> idle
 * again with the clock reset. The sphere hangs on its hoist and sways a
 * little: a damped pendulum the pointer's wind and the page's scroll push.
 */

export type Phase = "idle" | "counting" | "flash";

export interface Gadget {
  phase: Phase;
  /** Seconds in this phase. */
  t: number;
  /** What the clock shows, in seconds (COUNT at rest). */
  shown: number;
  /** The lamp: 1 just after a tick, falling to 0. */
  lamp: number;
  /** The flash's strength, 0..1 (1 = the whole hero white). */
  flash: number;
  /** The sphere's swing on its hoist (radians) and its speed. */
  swing: number;
  swingV: number;
  /** A fine tremble in the last second (0..1). */
  tremble: number;
}

/** Seconds on the clock, and the flash's hold and fade (s). */
export const COUNT = 5;
export const FLASH_HOLD = 0.4;
export const FLASH_FADE = 3.4;

export function createGadget(): Gadget {
  return { phase: "idle", t: 0, shown: COUNT, lamp: 0, flash: 0, swing: 0, swingV: 0, tremble: 0 };
}

/** A click: start the countdown. False once it is running or flashing. */
export function arm(g: Gadget): boolean {
  if (g.phase !== "idle") return false;
  g.phase = "counting";
  g.t = 0;
  g.shown = COUNT;
  g.lamp = 1;
  return true;
}

/** Wind on the hanging sphere (pointer, scroll). */
export function push(g: Gadget, force: number): void {
  g.swingV += Math.max(-0.5, Math.min(0.5, force));
}

/** The flash's strength `t` seconds after zero: full while held, then away fast at first and slowly at the end. */
export function flashAt(t: number): number {
  if (t <= FLASH_HOLD) return 1;
  const k = Math.min(1, (t - FLASH_HOLD) / FLASH_FADE);
  return (1 - k) ** 2.6;
}

/** Advances the gadget; false once everything is still. */
export function stepGadget(g: Gadget, dt: number): boolean {
  g.t += dt;
  // The pendulum: slow (a heavy thing on a short chain), lightly damped, never far.
  g.swingV += (-9 * g.swing - 1.1 * g.swingV) * dt;
  g.swing += g.swingV * dt;
  if (Math.abs(g.swing) > 0.05) {
    g.swing = Math.sign(g.swing) * 0.05;
    g.swingV *= -0.4;
  }
  g.lamp = Math.max(0, g.lamp - dt * 2.6);
  if (g.phase === "counting") {
    const left = Math.max(0, COUNT - Math.floor(g.t));
    if (left !== g.shown) {
      g.shown = left;
      g.lamp = 1;
    }
    g.tremble = Math.max(0, Math.min(1, g.t - (COUNT - 1.2)));
    if (g.t >= COUNT) {
      g.phase = "flash";
      g.t = 0;
      g.shown = 0;
      g.flash = 1;
      g.tremble = 0;
      // The blast shoves it.
      g.swingV += 0.3;
    }
    return true;
  }
  if (g.phase === "flash") {
    g.flash = flashAt(g.t);
    if (g.t >= FLASH_HOLD + FLASH_FADE) {
      g.phase = "idle";
      g.t = 0;
      g.flash = 0;
      g.shown = COUNT;
    }
    return true;
  }
  const still = Math.abs(g.swing) < 0.0004 && Math.abs(g.swingV) < 0.002 && g.lamp === 0;
  if (still) {
    g.swing = 0;
    g.swingV = 0;
  }
  return !still;
}

/** The clock's text for a number of seconds: "00:05". */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
