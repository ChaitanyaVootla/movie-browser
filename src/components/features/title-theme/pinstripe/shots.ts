/** Pure: shots that the cloth stops. Each comes in, flattens against it, hangs there for a moment and drops. */
import type { Rng } from "../kit";
import type { Press } from "./ripple";
import type { Slug } from "./scene";

const COMES = 0.085;
const FLATTENS = 0.075;
/** How long the cloth holds it, for the first and for the ones that follow. */
const HOLDS = [0.46, 0.2] as const;
const GRAVITY = 1750;

type Angles = [number, number, number];
/** From the page to the shot, column by column: the transpose of Rz Ry Rx. */
export function turnOf([x, y, z]: Angles): number[] {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  // Rows of Rz Ry Rx are the columns of its transpose.
  return [e * c, e * d * b - f * a, e * d * a + f * b, f * c, f * d * b + e * a, f * d * a - e * b, -d, c * b, c * a];
}

export interface Shot {
  t: number;
  /** Seconds until it is fired. */
  wait: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  first: boolean;
  hit: boolean;
  fell: boolean;
  gone: boolean;
  angles: Angles;
  spin: Angles;
  press: Press | null;
  mark: number;
  /** How far the cloth is drawn into creases round it. */
  deep: number;
  /** Where it struck. */
  at: { x: number; y: number };
}
export const shotAt = (x: number, y: number, wait: number, first: boolean, rng: Rng): Shot => ({
  t: 0,
  wait,
  x,
  y,
  vx: 0,
  vy: 0,
  first,
  hit: false,
  fell: false,
  gone: false,
  angles: [-0.34 - rng() * 0.3, 0.3 + rng() * 0.3, rng() * 6.28],
  spin: [6 + rng() * 6, (rng() - 0.5) * 9, (rng() - 0.5) * 5],
  press: null,
  mark: 0,
  deep: 0,
  at: { x, y },
});

export interface Struck {
  /** The cloth is struck now, or throws it off now. */
  hit: boolean;
  thrown: boolean;
}
export function stepShot(s: Shot, dt: number, u: number, floor: number): Struck {
  const out = { hit: false, thrown: false };
  if (s.wait > 0) {
    s.wait -= dt;
    return out;
  }
  s.t += dt;
  s.deep += ((s.press ? 1 : 0) - s.deep) * (1 - Math.exp(-dt * (s.press ? 26 : 9)));
  s.mark = s.hit ? s.mark * Math.exp(-dt * (s.t < 1.4 ? 0.12 : 1.7)) : 0;
  if (!s.hit && s.t >= COMES) {
    s.hit = out.hit = true;
    s.mark = 1;
    s.press = { x: s.x, y: s.y, radius: 62 * u, depth: (s.first ? -76 : -56) * u, speed: 85 };
  }
  const holds = HOLDS[s.first ? 0 : 1];
  if (s.hit && !s.fell && s.t >= COMES + holds) {
    s.fell = out.thrown = true;
    s.press = null;
    s.vx = (s.spin[1] / 4.5) * 46 * u;
    s.vy = -90 * u;
  }
  if (s.fell && !s.gone) {
    s.vy += GRAVITY * u * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    for (let k = 0; k < 3; k++) s.angles[k] += s.spin[k] * dt;
    if (s.y > floor + 90 * u) s.gone = true;
  }
  return out;
}
export const shotDone = (s: Shot): boolean => s.gone && s.mark < 0.012 && s.deep < 0.012;

const ease = (k: number) => k * k * (3 - 2 * k);
export function slugOf(s: Shot, u: number): Slug | null {
  if (s.wait > 0 || s.gone || s.t <= 0) return null;
  const come = Math.min(1, s.t / COMES);
  const flat = ease(Math.max(0, Math.min(1, (s.t - COMES) / FLATTENS)));
  const fall = s.fell ? s.t - COMES - HOLDS[s.first ? 0 : 1] : 0;
  const near = (1 - come) ** 2;
  return {
    x: s.x + near * 120 * u,
    y: s.y - near * 150 * u,
    radius: (26 + near * 44 + Math.min(fall * 18, 7)) * u,
    there: Math.min(1, come * 2.2),
    flat,
    high: near * 150 * u + (s.fell ? Math.min(46, 8 + fall * 130) * u : 3 * u),
    turn: turnOf(s.angles),
  };
}
