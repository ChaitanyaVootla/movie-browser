/** His swims as curves: a way through the water, the loop of joy, the lap round and through the title. Pure. */
import type { Rect } from "../kit";
import type { Stop } from "./places";

export interface Knot extends Stop {
  /** Seconds from the start. */
  t: number;
}

/** Puts a time on every stop: `speed` px/s, never two knots at once. */
export function timed(stops: readonly Stop[], speed: number, from = 0): Knot[] {
  let t = from;
  return stops.map((s, i) => {
    if (i) {
      const p = stops[i - 1];
      t += Math.max(s.slow ?? 0.09, Math.hypot(s.x - p.x, s.y - p.y, (s.z - p.z) * 0.5) / speed);
    }
    return { ...s, t };
  });
}

/** Found: a loop out towards the glass and back, `turn` = 1 clockwise, -1 the other way. */
export function joyLoop(at: Stop, length: number, turn: 1 | -1): Stop[] {
  const r = length * 0.62;
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    const near = 0.5 - 0.5 * Math.cos(a);
    return { x: at.x + turn * Math.sin(a) * r * 1.15, y: at.y - (1 - Math.cos(a)) * r * 0.62 + r * 0.3, z: 40 + near * 190, s: 1.05 + near * 0.8 };
  });
}

export interface LapInput {
  /** The letters' box. */
  ink: Rect;
  /** The opening in the O, layer px. */
  hole: { x: number; y: number; r: number };
  home: Stop;
  length: number;
  phone: boolean;
}
/** The way home after a good game: over the title, round its far end, back behind the letters, out through the O at you. */
export function titleLap(o: LapInput): Stop[] {
  const { ink, hole, home, length } = o;
  const X = (u: number) => ink.left + ink.width * u;
  const Y = (v: number) => ink.top + ink.height * v;
  const at = (x: number, y: number, z: number, s: number): Stop => ({ x, y, z, s });
  // At the opening the whole fish must fit through it, head first.
  const thin = (hole.r * 2.5) / length;
  const loom = o.phone ? 1.25 : 1.6;
  const through = [
    at(hole.x - ink.width * 0.045, hole.y - ink.height * 0.12, -80, thin * 1.35),
    // The moment of the whole swim: he squeezes out of the O and grows towards you.
    { ...at(hole.x, hole.y, 0, thin), slow: 0.3 },
    { ...at(hole.x + ink.width * (o.phone ? -0.02 : 0.03), hole.y + ink.height * 0.03, 130, 0.84), slow: 0.34 },
  ];
  return home.x > hole.x
    ? [
        at(X(0.86), Y(0.1), 130, 1.14),
        at(X(0.52), Y(0.2), 120, 1.04),
        at(X(0.17), Y(0.46), 90, 0.94),
        at(X(-0.03), Y(0.6), 0, 0.8),
        at(X(0.17), Y(0.58), -70, 0.74),
        at(X(0.5), Y(0.2), -110, 0.72),
        at(X(0.74), Y(0.17), -110, 0.6),
        ...through,
        { ...at(X(1.07), Y(0.52), 190, loom), slow: 0.34 },
        at(home.x - length * 0.4, home.y - length * 0.45, 120, 1.18),
        home,
      ]
    : [
        at(X(0.12), Y(0.12), 90, 1.05),
        at(X(0.5), Y(0.1), 110, 1.12),
        at(X(0.9), Y(0.14), 90, 1),
        at(X(1.05), Y(0.42), 0, 0.84),
        at(X(0.92), Y(0.72), -70, 0.72),
        at(X(0.62), Y(0.2), -110, 0.72),
        at(X(0.74), Y(0.14), -100, 0.6),
        ...through,
        { ...at(X(0.58), Y(0.5), 170, loom), slow: 0.34 },
        at(X(0.16), Y(0.44), 120, 1.2),
        home,
      ];
}

export const routeSeconds = (knots: readonly Knot[]): number => knots[knots.length - 1].t;

/** A smooth curve through the knots, each at its own time (non-uniform Catmull-Rom). */
export function sampleRoute(knots: readonly Knot[], t: number): Stop {
  const last = knots.length - 1;
  if (t <= knots[0].t) return knots[0];
  if (t >= knots[last].t) return knots[last];
  let i = 0;
  while (t > knots[i + 1].t) i++;
  const [a, b] = [knots[i], knots[i + 1]];
  const [p, n] = [knots[Math.max(0, i - 1)], knots[Math.min(last, i + 2)]];
  const h = b.t - a.t;
  const u = (t - a.t) / h;
  const [u2, u3] = [u * u, u * u * u];
  const mix = (key: "x" | "y" | "z" | "s"): number => {
    const ma = (b[key] - p[key]) / Math.max(1e-3, b.t - p.t);
    const mb = (n[key] - a[key]) / Math.max(1e-3, n.t - a.t);
    return (2 * u3 - 3 * u2 + 1) * a[key] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[key] + (u3 - u2) * h * mb;
  };
  return { x: mix("x"), y: mix("y"), z: mix("z"), s: Math.max(0.1, mix("s")) };
}
