/**
 * One atokirina' (woodsprite, a seed of the Tree of Souls), as in the film:
 * a small glowing seed at the bottom, and from it a fountain of fine
 * filaments that rise, fan out, arch over and droop like a weeping willow,
 * each ending in a bright droplet. It swims like a jellyfish: the fountain
 * gathers into a tall bud (a quick push up along its lean), then slowly opens
 * and droops again while it sinks a little, so it bobs. A couple of faint
 * short wisps trail under the seed.
 *
 * The ribs are laid out in 3D around the seed (azimuth α, a profile in the
 * radial/vertical plane) and projected: x = r·sin(α), y = −z. The whole
 * fountain turns slowly, so ribs swing round its front and back. Every rib
 * and wisp is a follow-the-leader verlet chain pulled toward that projected
 * rest shape, stiff at the root and loose at the tip, so it trails and
 * settles with real secondary motion.
 *
 * Pure simulation (no DOM): `stepWisp` advances one 60 Hz step.
 */

import type { Home } from "./layout";

export const RIB_NODES = 7;
export const TENDRIL_NODES = 6;
/** Share of the pulse cycle spent contracting (fast); the rest opens slowly. */
const CONTRACT = 0.24;
const VIEW_SIN = Math.sin(0.32);
const VIEW_COS = Math.cos(0.32);
const MAX_NODES = Math.max(RIB_NODES, TENDRIL_NODES);

export interface Chain {
  /** Nodes, root first. The root follows the body every step. */
  x: Float32Array;
  y: Float32Array;
  px: Float32Array;
  py: Float32Array;
  /** Rest length of each segment (k-1 → k); index 0 unused. Re-set from the projected shape. */
  len: Float32Array;
  /** True 3D length of one segment. */
  seg: number;
}

export interface Wisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  depth: number;
  /** Rib length, CSS px. */
  size: number;
  /** Pulse phase 0..1 and period, seconds. */
  phase: number;
  period: number;
  /** Lean, radians (0 = upright). */
  rot: number;
  /** Slow turn of the fountain around its axis. */
  spin: number;
  spinRate: number;
  /** Wander: two slow sines per axis. */
  wa: number;
  wb: number;
  wf1: number;
  wf2: number;
  wp1: number;
  wp2: number;
  /** Per rib: azimuth around the axis, length factor, how far it droops. */
  azimuth: Float32Array;
  ribLen: Float32Array;
  droop: Float32Array;
  ribs: Chain[];
  tendrils: Chain[];
  tendrilAngle: Float32Array;
  /** Smoothed brightness (1 = resting). */
  glow: number;
  /** 0..1 fade-in after the page loads. */
  fade: number;
  /** Until this time (ms) it ignores the pointer (scattered). */
  startledUntil: number;
  /** 0 free, 1 follows the pointer at a distance, 2 clings to it. */
  role: 0 | 1 | 2;
  slotAngle: number;
  slotRadius: number;
}

export interface WispStyle {
  ribs: number;
  tendrils: number;
  /** Liveliness of drift and bob (params.drift). */
  drift: number;
  /** Slower pulse, longer and wavier wisps under water. */
  sea: boolean;
}

export interface Steer {
  /** Seconds since start (wander clock). */
  t: number;
  /** Time now, ms. */
  now: number;
  /** Pointer in canvas space, or null. */
  px: number | null;
  py: number | null;
  /** Wind from the phone's tilt, px/step². */
  windX: number;
}

function chain(n: number, seg: number, x: number, y: number): Chain {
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

export function createWisp(home: Home, baseSize: number, style: WispStyle, random: () => number): Wisp {
  const size = baseSize * (0.62 + 0.5 * home.depth);
  const ribCount = style.ribs;
  const azimuth = new Float32Array(ribCount);
  const ribLen = new Float32Array(ribCount);
  const droop = new Float32Array(ribCount);
  for (let i = 0; i < ribCount; i++) {
    azimuth[i] = (i / ribCount) * Math.PI * 2 + (random() - 0.5) * 0.4;
    ribLen[i] = 0.8 + random() * 0.4;
    droop[i] = 0.85 + random() * 0.3;
  }
  const tendrilAngle = new Float32Array(style.tendrils);
  for (let i = 0; i < style.tendrils; i++) {
    tendrilAngle[i] = (i / Math.max(1, style.tendrils - 1) - 0.5) * 0.7 + (random() - 0.5) * 0.15;
  }
  const tendrilLen = size * (style.sea ? 0.95 : 0.7) * (0.8 + random() * 0.4);
  return {
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    homeX: home.x,
    homeY: home.y,
    depth: home.depth,
    size,
    phase: random(),
    period: (style.sea ? 4.6 : 3.4) * (0.85 + random() * 0.35),
    rot: (random() - 0.5) * 0.3,
    spin: random() * Math.PI * 2,
    spinRate: (random() < 0.5 ? -1 : 1) * (0.1 + random() * 0.1),
    wa: (26 + random() * 30) * home.depth,
    wb: (14 + random() * 18) * home.depth,
    wf1: 0.07 + random() * 0.06,
    wf2: 0.09 + random() * 0.07,
    wp1: random() * Math.PI * 2,
    wp2: random() * Math.PI * 2,
    azimuth,
    ribLen,
    droop,
    ribs: Array.from({ length: ribCount }, (_, i) =>
      chain(RIB_NODES, (size * ribLen[i]) / (RIB_NODES - 1), home.x, home.y)
    ),
    tendrils: Array.from({ length: style.tendrils }, () =>
      chain(TENDRIL_NODES, tendrilLen / (TENDRIL_NODES - 1), home.x, home.y)
    ),
    tendrilAngle,
    glow: 1,
    fade: 0,
    startledUntil: 0,
    role: 0,
    slotAngle: 0,
    slotRadius: 0,
  };
}

/** How gathered the fountain is, 0 open .. 1 a tall bud: fast close, slow ease open. */
export function contraction(phase: number): number {
  if (phase < CONTRACT) {
    const u = phase / CONTRACT;
    return 1 - (1 - u) * (1 - u);
  }
  const u = (phase - CONTRACT) / (1 - CONTRACT);
  // Relaxes quickly, then rests open (a jellyfish between beats).
  return (1 - u) * (1 - u);
}

const TX = new Float32Array(MAX_NODES);
const TY = new Float32Array(MAX_NODES);

/**
 * A rib's projected rest shape into TX/TY: the profile's angle from vertical
 * grows along the rib (rise, fan, arch over, droop), then it is turned to its
 * azimuth, projected, and leaned.
 */
function ribShape(c: Chain, azimuth: number, droop: number, gather: number, rot: number) {
  const n = c.x.length;
  // Open: rises at ~11° and droops to ~150° at the tip. Gathered: a tall bud.
  const a0 = 0.24 - 0.16 * gather;
  const bend = (2.75 - 1.55 * gather) * droop;
  const sa = Math.sin(azimuth);
  // Seen from a little above: the rim of the dome reads as an ellipse, front ribs lower.
  const ca = Math.cos(azimuth) * VIEW_SIN;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  let r = 0;
  let z = 0;
  TX[0] = c.x[0];
  TY[0] = c.y[0];
  for (let k = 1; k < n; k++) {
    const s = (k - 0.5) / (n - 1);
    const th = a0 + bend * s * s * (1.35 - 0.35 * s);
    r += Math.sin(th) * c.seg;
    z += Math.cos(th) * c.seg;
    const lx = r * sa;
    const ly = -z * VIEW_COS + r * ca;
    TX[k] = c.x[0] + lx * cr - ly * sr;
    TY[k] = c.y[0] + lx * sr + ly * cr;
  }
}

/** A trailing wisp's rest shape under the seed, with a slow travelling wave. */
function tendrilShape(c: Chain, angle: number, wave: number, amp: number) {
  const n = c.x.length;
  TX[0] = c.x[0];
  TY[0] = c.y[0];
  for (let k = 1; k < n; k++) {
    const a = angle + Math.sin(wave - k * 0.7) * amp * (k / n);
    TX[k] = TX[k - 1] + Math.sin(a) * c.seg;
    TY[k] = TY[k - 1] - Math.cos(a) * c.seg;
  }
}

/** Rest lengths from the target shape (the projection foreshortens ribs). */
function lengthsFromTargets(c: Chain) {
  for (let k = 1; k < c.x.length; k++) c.len[k] = Math.hypot(TX[k] - TX[k - 1], TY[k] - TY[k - 1]);
}

/**
 * Pull nodes toward their targets, then keep every segment at its rest length.
 * One call covers `steps` 60 Hz steps (the chains advance once per drawn
 * frame): stiffness and damping are compounded to match.
 */
function relax(c: Chain, damp: number, stiffRoot: number, stiffTip: number, steps: number) {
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
    const d = Math.hypot(dx, dy) || 1e-6;
    const f = c.len[k] / d;
    c.x[k] = c.x[k - 1] + dx * f;
    c.y[k] = c.y[k - 1] + dy * f;
  }
}

function snap(c: Chain) {
  for (let k = 1; k < c.x.length; k++) {
    c.x[k] = TX[k];
    c.y[k] = TY[k];
  }
  c.px.set(c.x);
  c.py.set(c.y);
}

/** Snaps every chain onto its rest shape (the still frame, and the first frame). */
export function settleWisp(w: Wisp, style: WispStyle) {
  const g = contraction(w.phase);
  w.ribs.forEach((rib, i) => {
    rib.x[0] = w.x;
    rib.y[0] = w.y;
    ribShape(rib, w.azimuth[i] + w.spin, w.droop[i], g, w.rot);
    lengthsFromTargets(rib);
    snap(rib);
  });
  w.tendrils.forEach((t, i) => {
    t.x[0] = w.x;
    t.y[0] = w.y;
    tendrilShape(t, w.rot + Math.PI + w.tendrilAngle[i], i * 1.7, style.sea ? 0.5 : 0.35);
    lengthsFromTargets(t);
    snap(t);
  });
}

/**
 * Advances one 60 Hz step. The body always steps; its ribs and wisps advance
 * only when `chainSteps` > 0, covering that many steps at once (the
 * controller passes the frame's step count on its last step, 0 before).
 */
export function stepWisp(w: Wisp, style: WispStyle, steer: Steer, chainSteps = 1) {
  const drift = style.drift;
  const clinging = w.role === 2;
  const startled = steer.now < w.startledUntil;
  // Pulse: faster while it clings (and brighter), fastest just after a scare.
  const rate = startled ? 1.9 : clinging ? 1.3 : 1;
  w.phase += rate / (w.period * 60);
  if (w.phase >= 1) w.phase -= 1;
  const g = contraction(w.phase);
  w.spin += w.spinRate / 60;
  if (w.fade < 1) w.fade = Math.min(1, w.fade + 1 / 110);

  let tx: number;
  let ty: number;
  let pull: number;
  const toPointer = steer.px !== null && steer.py !== null && w.role !== 0 && !startled;
  if (toPointer && steer.px !== null && steer.py !== null) {
    const a = w.slotAngle + steer.t * (clinging ? 0.3 : 0.14) * (w.spinRate > 0 ? 1 : -1);
    tx = steer.px + Math.cos(a) * w.slotRadius;
    // The fountain rises above its seed: aim the seed a little below the slot.
    ty = steer.py + Math.sin(a) * w.slotRadius * 0.75 + w.size * 0.5;
    pull = clinging ? 0.004 : 0.0017;
  } else {
    tx = w.homeX + w.wa * drift * Math.sin(steer.t * w.wf1 * drift + w.wp1);
    ty = w.homeY + w.wb * drift * Math.sin(steer.t * w.wf2 * drift + w.wp2);
    pull = 0.0011 * (0.6 + 0.4 * drift);
  }
  let ax = (tx - w.x) * pull + steer.windX * w.depth;
  let ay = (ty - w.y) * pull;
  // Jellyfish swimming: a push along the lean while it gathers, a slow sink after.
  if (w.phase < CONTRACT) {
    const thrust = 0.012 * (0.55 + 0.45 * drift) * w.depth;
    ax += Math.sin(w.rot) * thrust;
    ay -= Math.cos(w.rot) * thrust;
  }
  ay += 0.0036 * (0.55 + 0.45 * drift) * w.depth;
  const near = toPointer ? Math.hypot(tx - w.x, ty - w.y) : Infinity;
  const drag = near < 60 ? 0.92 : 0.963;
  w.vx = (w.vx + ax) * drag;
  w.vy = (w.vy + ay) * drag;
  const cap = startled ? 9 : 2.6;
  const sp = Math.hypot(w.vx, w.vy);
  if (sp > cap) {
    w.vx *= cap / sp;
    w.vy *= cap / sp;
  }
  w.x += w.vx;
  w.y += w.vy;

  // Lean into the motion; a clinging one leans toward the pointer.
  let lean = Math.max(-0.5, Math.min(0.5, w.vx * 0.3));
  if (clinging && steer.px !== null) lean = Math.max(-0.4, Math.min(0.4, (steer.px - w.x) / 140));
  w.rot += (lean - w.rot) * 0.035;

  // Brightness breathes with the pulse; brighter when it clings.
  const glowTarget = 0.85 + 0.35 * g + (clinging && !startled ? 0.75 : 0);
  w.glow += (glowTarget - w.glow) * 0.06;
  if (chainSteps <= 0) return;

  for (let i = 0; i < w.ribs.length; i++) {
    const rib = w.ribs[i];
    rib.x[0] = w.x;
    rib.y[0] = w.y;
    ribShape(rib, w.azimuth[i] + w.spin, w.droop[i], g, w.rot);
    lengthsFromTargets(rib);
    relax(rib, 0.86, 0.38, 0.07, chainSteps);
  }
  const amp = style.sea ? 0.5 : 0.35;
  const rate2 = style.sea ? 0.9 : 1.3;
  for (let i = 0; i < w.tendrils.length; i++) {
    const t = w.tendrils[i];
    t.x[0] = w.x;
    t.y[0] = w.y;
    tendrilShape(t, w.rot + Math.PI + w.tendrilAngle[i], steer.t * rate2 + i * 1.7 + w.wp1, amp);
    lengthsFromTargets(t);
    relax(t, 0.9, 0.12, 0.03, chainSteps);
  }
}

/** Is rib `i` on the front of the fountain (facing the viewer)? */
export function ribFacing(w: Wisp, i: number): number {
  return Math.cos(w.azimuth[i] + w.spin);
}
