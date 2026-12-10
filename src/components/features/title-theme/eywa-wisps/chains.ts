/**
 * A woodsprite's filaments as follow-the-leader verlet chains (v1's model). Each
 * is pulled toward its rest shape, stiff at the root and loose at the tip, then
 * held at its segment lengths: when the bell draws in the tips arrive late, on
 * the glide they stream behind and settle. Pure (no DOM).
 *
 * The filaments are laid out in 3D around the bell's axis (azimuth, a profile in
 * the radial/axial plane) and projected: seen from a little above, so the rim
 * reads as an ellipse.
 */

export interface Chain {
  /** Nodes, root first. The root follows the body every step. */
  x: Float32Array;
  y: Float32Array;
  px: Float32Array;
  py: Float32Array;
  /** Rest length of each segment (k-1 → k), from the projected shape; index 0 unused. */
  len: Float32Array;
  /** True 3D length of one segment. */
  seg: number;
}

export const RIB_NODES = 7;
export const TENDRIL_NODES = 5;
const MAX_NODES = Math.max(RIB_NODES, TENDRIL_NODES);
const VIEW_SIN = Math.sin(0.32);
const VIEW_COS = Math.cos(0.32);

/** Scratch targets for the chain being updated. */
const TX = new Float32Array(MAX_NODES);
const TY = new Float32Array(MAX_NODES);

export function makeChain(n: number, seg: number, x: number, y: number): Chain {
  const c: Chain = {
    x: new Float32Array(n),
    y: new Float32Array(n),
    px: new Float32Array(n),
    py: new Float32Array(n),
    len: new Float32Array(n).fill(seg),
    seg,
  };
  c.x.fill(x);
  c.px.fill(x);
  for (let i = 0; i < n; i++) {
    c.y[i] = y - i * seg;
    c.py[i] = c.y[i];
  }
  return c;
}

/**
 * A bell filament's rest shape into the scratch targets. Its angle from the
 * axis grows along it: it leaves the hub at `rise`, fans out, arches over and
 * droops, `rise + bend` at the tip (`early` > 1 bends it sooner). Then it is turned to its azimuth, projected,
 * and rotated to the sprite's heading (0 = up, clockwise).
 */
export function ribShape(c: Chain, azimuth: number, rise: number, bend: number, early: number, heading: number) {
  const n = c.x.length;
  const sa = Math.sin(azimuth);
  const ca = Math.cos(azimuth) * VIEW_SIN;
  const cr = Math.cos(heading);
  const sr = Math.sin(heading);
  let r = 0;
  let z = 0;
  TX[0] = c.x[0];
  TY[0] = c.y[0];
  for (let k = 1; k < n; k++) {
    const s = (k - 0.5) / (n - 1);
    const th = rise + bend * s * (early - (early - 1) * s);
    r += Math.sin(th) * c.seg;
    z += Math.cos(th) * c.seg;
    const lx = r * sa;
    const ly = -z * VIEW_COS + r * ca;
    TX[k] = c.x[0] + lx * cr - ly * sr;
    TY[k] = c.y[0] + lx * sr + ly * cr;
  }
}

/** A short trailing wisp under the seed, with a slow travelling wave. `angle`: 0 = up, clockwise. */
export function tendrilShape(c: Chain, angle: number, wave: number, amp: number) {
  const n = c.x.length;
  TX[0] = c.x[0];
  TY[0] = c.y[0];
  for (let k = 1; k < n; k++) {
    const a = angle + Math.sin(wave - k * 0.7) * amp * (k / n);
    TX[k] = TX[k - 1] + Math.sin(a) * c.seg;
    TY[k] = TY[k - 1] - Math.cos(a) * c.seg;
  }
}

/** Rest lengths from the target shape (the projection foreshortens). */
export function lengthsFromTargets(c: Chain) {
  for (let k = 1; k < c.x.length; k++) c.len[k] = Math.hypot(TX[k] - TX[k - 1], TY[k] - TY[k - 1]);
}

/**
 * Pull nodes toward their targets, then keep every segment at its rest length.
 * One call covers `steps` 60 Hz steps (the chains advance once per drawn
 * frame): stiffness and damping are compounded to match.
 */
export function relax(c: Chain, damp: number, stiffRoot: number, stiffTip: number, steps: number) {
  const n = c.x.length;
  const d = steps === 1 ? damp : damp ** steps;
  for (let k = 1; k < n; k++) {
    const s = k / (n - 1);
    const s1 = stiffRoot + (stiffTip - stiffRoot) * s;
    const stiff = steps === 1 ? s1 : 1 - (1 - s1) ** steps;
    const vx = (c.x[k] - c.px[k]) * d;
    const vy = (c.y[k] - c.py[k]) * d;
    c.px[k] = c.x[k];
    c.py[k] = c.y[k];
    c.x[k] += vx + (TX[k] - c.x[k]) * stiff;
    c.y[k] += vy + (TY[k] - c.y[k]) * stiff;
  }
  for (let k = 1; k < n; k++) {
    const dx = c.x[k] - c.x[k - 1];
    const dy = c.y[k] - c.y[k - 1];
    const dist = Math.hypot(dx, dy) || 1e-6;
    const f = c.len[k] / dist;
    c.x[k] = c.x[k - 1] + dx * f;
    c.y[k] = c.y[k - 1] + dy * f;
  }
}

/** Puts the chain exactly on its targets, at rest. */
export function snap(c: Chain) {
  for (let k = 1; k < c.x.length; k++) {
    c.x[k] = TX[k];
    c.y[k] = TY[k];
  }
  c.px.set(c.x);
  c.py.set(c.y);
}

/** Moves a whole chain, velocities kept. */
export function shiftChain(c: Chain, dx: number, dy: number) {
  for (let k = 0; k < c.x.length; k++) {
    c.x[k] += dx;
    c.px[k] += dx;
    c.y[k] += dy;
    c.py[k] += dy;
  }
}
