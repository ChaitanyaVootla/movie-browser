/** How the sheet moves: it stirs in a draught, and a click takes it through the open sheet to the next figure. Pure. */
import { smoothstep, springAtRest, stepSpring, type Spring } from "../kit";

/** Seconds a refold takes. */
export const REFOLD = 3;
export interface Paper {
  /** Index in FIGURES shown now. */
  figure: number;
  /** Seconds into the refold, or -1 at rest. */
  t: number;
  swapped: boolean;
  /** Wings: 0 rest, 1 down, below 0 lifted. */
  flutter: Spring;
  yaw: Spring;
  /** Height off the table. */
  hop: Spring;
}
export const createPaper = (): Paper => ({ figure: 0, t: -1, swapped: false, flutter: { x: 0, v: 0 }, yaw: { x: 0, v: 0 }, hop: { x: 0, v: 0 } });

export interface PaperState {
  /** 0 = figure, 1 = flat sheet. */
  open: number;
  /** Extra height, sheet sides. */
  lift: number;
  /** The open sheet turns over once, radians. */
  flip: number;
}

/** Pure: where a refold is after `t` seconds. The flat sheet comes at the middle, where the figures change places. */
export function refoldState(t: number): PaperState {
  if (t < 0 || t >= REFOLD) return { open: 0, lift: 0, flip: 0 };
  const k = t / REFOLD;
  const half = k < 0.5 ? k * 2 : (1 - k) * 2;
  // Slow at the figure (it starts to give), quick through the open middle, a breath as a flat sheet.
  const open = smoothstep(0.06, 0.86, half);
  return { open, lift: 0.2 * smoothstep(0, 0.32, half), flip: Math.PI * 2 * smoothstep(0.4, 0.6, k) };
}

/** Pure: how plainly each figure's creases show. The old ones stay as faint scars; the fresh set comes up while the sheet is open. */
export function creaseWear(p: Paper, figures: number): number[] {
  const fresh = p.t < 0 ? 1 : smoothstep(-0.45, 0.45, p.t - REFOLD / 2);
  const next = p.t < 0 || p.swapped ? p.figure : (p.figure + 1) % figures;
  const last = (next + figures - 1) % figures;
  return Array.from({ length: figures }, (_, i) => 0.3 + 0.7 * (i === next ? fresh : i === last ? 1 - fresh : 0));
}

/** Steps it; returns true while anything moves. */
export function stepPaper(p: Paper, dt: number, figures: number): boolean {
  stepSpring(p.flutter, 0, dt, 2.1, 0.2);
  stepSpring(p.yaw, 0, dt, 0.8, 0.5);
  stepSpring(p.hop, 0, dt, 2.4, 0.55);
  if (p.hop.x < 0) {
    p.hop.x = 0;
    p.hop.v = Math.abs(p.hop.v) > 0.25 ? -p.hop.v * 0.3 : 0;
  }
  if (p.t >= 0) {
    p.t += dt;
    if (!p.swapped && p.t >= REFOLD / 2) {
      p.swapped = true;
      p.figure = (p.figure + 1) % figures;
    }
    if (p.t >= REFOLD) {
      p.t = -1;
      p.swapped = false;
      // It lands and the folds give once.
      p.flutter.v += 5;
      p.yaw.v += 0.5;
    }
    return true;
  }
  return !(springAtRest(p.flutter, 0, 0.004) && springAtRest(p.yaw, 0, 0.002) && springAtRest(p.hop, 0, 0.002));
}

export function startRefold(p: Paper): boolean {
  if (p.t >= 0) return true;
  p.t = 0;
  p.swapped = false;
  return true;
}

/** A pointer going by moves the air: `side` -1..1 (it comes from the left or the right), `near` 0..1. */
export function draught(p: Paper, side: number, near: number, speed: number): void {
  const push = near * Math.min(1, speed / 900);
  p.flutter.v += push * 3.2 * (p.flutter.v >= 0 ? 1 : -1);
  p.yaw.v += -side * push * 0.9;
  p.hop.v += push * 0.34;
}
