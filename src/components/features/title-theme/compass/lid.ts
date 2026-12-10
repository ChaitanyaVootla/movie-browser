/**
 * The lid's little event: it closes gently (0.5 s, eased all the way down,
 * no snap), stays shut 1.5 s, and falls open again with a soft overshoot
 * (it swings a touch past lying back, then settles). Pure.
 */

export const CLOSE_MS = 500;
export const SHUT_MS = 1500;
export const OPEN_MS = 800;

export interface Lid {
  phase: "open" | "closing" | "shut" | "opening";
  /** When the current phase began (ms). */
  t0: number;
  /** Angle from shut (radians). */
  phi: number;
}

/** smootherstep: zero velocity and acceleration at both ends. */
export function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Ease-out with a small overshoot (about 6%) and a settle. */
export function easeOutSettle(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  const s = 1.1;
  const u = x - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

/** Advances the lid to `now`: updates phase and angle. */
export function lidAngle(lid: Lid, now: number, open: number): void {
  if (lid.phase === "closing") {
    const t = (now - lid.t0) / CLOSE_MS;
    if (t >= 1) {
      lid.phase = "shut";
      lid.t0 = now;
      lid.phi = 0;
    } else lid.phi = open * (1 - easeInOut(t));
  }
  if (lid.phase === "shut") {
    lid.phi = 0;
    if (now - lid.t0 >= SHUT_MS) {
      lid.phase = "opening";
      lid.t0 = now;
    }
  }
  if (lid.phase === "opening") {
    const t = (now - lid.t0) / OPEN_MS;
    if (t >= 1) {
      lid.phase = "open";
      lid.phi = open;
    } else lid.phi = open * easeOutSettle(t);
  }
  if (lid.phase === "open") lid.phi = open;
}

/** When the shut lid opens again (ms timestamp), or null. */
export function reopensAt(lid: Lid): number | null {
  return lid.phase === "shut" ? lid.t0 + SHUT_MS : null;
}
