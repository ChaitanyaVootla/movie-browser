/**
 * Tooth shapes that really run on each other: clock teeth have straight flanks towards the centre below
 * the pitch line and a curve above it, drawn by a circle half as big as the mate rolling on the wheel.
 * All angles in radians, all lengths in works units (px of the 1440 px layout).
 */

const TAU = Math.PI * 2;

/** One height of a tooth: its radius, how far it reaches to both sides of its middle, and how clean it is (0 = oil, 1 = bright). */
export interface ToothLevel {
  r: number;
  /** Clockwise side and anticlockwise side (both positive). */
  a: number;
  b: number;
  clean: number;
}

export interface Gear {
  teeth: number;
  /** Pitch radius. */
  r: number;
  levels: ToothLevel[];
  /** Radius at the foot and at the tip of the teeth. */
  root: number;
  tip: number;
}

/** How much a flank drawn by a circle of radius `g` has leaned in at radius `r` of a wheel with pitch radius `R`. */
export function flankLean(R: number, g: number, r: number): number {
  if (r <= R) return 0;
  const c = ((R + g) ** 2 + g * g - r * r) / (2 * g * (R + g));
  const psi = Math.acos(Math.max(-1, Math.min(1, c)));
  return (psi * g) / R - Math.atan2(g * Math.sin(psi), R + g - g * Math.cos(psi));
}

/** Share of the pitch a tooth fills: together 0.9, the rest is the play between them. */
export const WHEEL_FILL = 0.5;
export const LEAF_FILL = 0.4;

function gear(teeth: number, r: number, mate: number, fill: number, up: number, down: number, round: number): Gear {
  const m = (2 * r) / teeth;
  const half = (fill * TAU) / teeth / 2;
  const root = r - down * m;
  // The tip stops where the two flanks would meet.
  let tip = r + up * m;
  while (tip > r && half - flankLean(r, mate / 2, tip) < half * 0.16) tip -= m * 0.02;
  const levels: ToothLevel[] = [];
  const add = (at: number, a: number, clean: number) => levels.push({ r: at, a, b: a, clean });
  const flare = (0.17 * TAU) / teeth;
  add(root, half + flare, 0);
  add(root + 0.16 * m, half + flare * 0.42, 0.06);
  add(root + 0.42 * m, half + flare * 0.06, 0.22);
  add(r - 0.42 * m, half, 0.7);
  add(r, half, 1);
  for (let i = 1; i <= 6; i++) {
    const s = Math.sin((i / 6) * (Math.PI / 2));
    const at = r + (tip - r) * s;
    const bend = Math.max(0, (s - (1 - round)) / round);
    add(at, (half - flankLean(r, mate / 2, at)) * Math.sqrt(Math.max(0.02, 1 - bend * bend * 0.96)), 1);
  }
  return { teeth, r, levels, root, tip };
}

/** A big wheel for a pinion of pitch radius `mate`. */
export const wheelGear = (teeth: number, r: number, mate: number): Gear => gear(teeth, r, mate, WHEEL_FILL, 1.32, 1.5, 0.22);
/** A pinion (few leaves, deep between them) for a wheel of pitch radius `mate`. */
export const pinionGear = (teeth: number, r: number, mate: number): Gear => gear(teeth, r, mate, LEAF_FILL, 0.8, 1.95, 0.6);

/**
 * Turn of wheel 2 (at angle `dir` from wheel 1) when wheel 1 stands at `a`, so that a tooth of the one
 * is in a gap of the other on the line between them.
 */
export function meshTurn(a: number, n1: number, n2: number, dir: number): number {
  const u1 = ((dir - a) * n1) / TAU;
  return dir + Math.PI - ((0.5 - u1) * TAU) / n2;
}

/** Whether a point (seen from the gear's own centre, the gear at angle `turn`) lies inside metal, and how deep (px along the arc). */
export function depthInside(g: Gear, turn: number, x: number, y: number): number {
  const r = Math.hypot(x, y);
  if (r >= g.tip) return 0;
  const pitch = TAU / g.teeth;
  let at = (Math.atan2(y, x) - turn) % pitch;
  if (at > pitch / 2) at -= pitch;
  if (at < -pitch / 2) at += pitch;
  if (r <= g.root) return g.root - r;
  const k = g.levels.findIndex((l) => l.r >= r);
  const [lo, hi] = [g.levels[k - 1], g.levels[k]];
  const half = lo.a + ((hi.a - lo.a) * (r - lo.r)) / (hi.r - lo.r);
  return Math.max(0, (half - Math.abs(at)) * r);
}

/** The outline of one tooth of the gear at angle `turn`, as points round its centre. */
export function toothOutline(g: Gear, turn: number): [number, number][] {
  const p = (r: number, t: number): [number, number] => [r * Math.cos(turn + t), r * Math.sin(turn + t)];
  return [...g.levels.map((l) => p(l.r, -l.a)), ...g.levels.map((l) => p(l.r, l.b)).reverse()];
}
