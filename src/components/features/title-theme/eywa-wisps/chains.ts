/**
 * A woodsprite's filaments as verlet chains: hair-fine strands rising from the
 * core into an open umbrella. Each is pulled toward its rest shape, stiff at
 * the root and loose at the tip (the tip follows ~120 ms late), then held at
 * its segment lengths: on a snap the tips trail and whip in, in the glide they
 * overshoot outward and settle. Pure (no DOM).
 */

export interface Chain {
  /** Nodes, root first. The root follows the core every step. */
  x: Float32Array;
  y: Float32Array;
  px: Float32Array;
  py: Float32Array;
  /** Rest length of each segment (k-1 → k), from the projected shape; index 0 unused. */
  len: Float32Array;
  /** True 3D length of one segment. */
  seg: number;
}

export const FILAMENT_NODES = 6;
/** Seen from a little above: the rim of the umbrella reads as an ellipse. */
const VIEW_SIN = Math.sin(0.3);
const VIEW_COS = Math.cos(0.3);

/** Scratch targets for the chain being updated. */
const TX = new Float32Array(FILAMENT_NODES);
const TY = new Float32Array(FILAMENT_NODES);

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
 * A filament's rest shape into the scratch targets. `angle` is how far its tip
 * leans from the umbrella's axis (radians); it curves outward along its length
 * (steeper at the root), is turned to its azimuth around the axis, projected,
 * and rotated to the sprite's heading (0 = up, clockwise).
 */
export function filamentShape(c: Chain, azimuth: number, angle: number, heading: number) {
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
    const th = angle * (0.55 + 0.6 * s);
    r += Math.sin(th) * c.seg;
    z += Math.cos(th) * c.seg;
    const lx = r * sa;
    const ly = -z * VIEW_COS + r * ca;
    TX[k] = c.x[0] + lx * cr - ly * sr;
    TY[k] = c.y[0] + lx * sr + ly * cr;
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
