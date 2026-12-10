/**
 * One atokirina' (woodsprite, a seed of the Tree of Souls). Form, from the film
 * stills: a small seed hanging on a short stalk under a hub, and from the hub a
 * fountain of hair-fine filaments that rise, fan out, arch over and droop past
 * the seed, each ending in a bright plume (v1's drawing, with the stalk and the
 * longer droop the stills show).
 *
 * It swims like a real jellyfish (Aurelia; Gemmell et al. 2013, McHenry & Jed
 * 2003), one smooth cycle of a few seconds:
 * 1. Contraction (28% of the cycle, about 0.9 s, eased in and out): the bell
 *    draws in and down (narrower, taller); the thrust follows the closing rate,
 *    so the speed swells and peaks near the end of the contraction.
 * 2. Relaxation (40%, longer than the contraction): the bell reopens; the
 *    refilling brakes it a little, then the stopping vortex gives a second,
 *    smaller push (passive energy recapture, about a quarter of the travel).
 * 3. Pause (32%): it glides open, slows under drag and sinks a little.
 * Nothing is ever set at once: the bell, the thrust, the pulse rate, the pulse
 * strength and the heading are all eased. It turns a few degrees a pulse (most
 * while contracting, as jellyfish do), so a change of course is a curve over
 * several pulses.
 *
 * Where it swims (goal, mode) is the controller's (`behaviour.ts`). Pure
 * simulation; CSS px and seconds.
 */

import {
  RIB_NODES,
  TENDRIL_NODES,
  lengthsFromTargets,
  makeChain,
  relax,
  ribShape,
  shiftChain,
  snap,
  tendrilShape,
  type Chain,
} from "./chains";

export { RIB_NODES, type Chain };

const DEG = Math.PI / 180;
const STEP_S = 1 / 60;
/** Shares of the pulse cycle. */
export const CONTRACT = 0.28;
export const RELAX = 0.4;
/** Passive energy recapture: a soft second push from late relaxation into the pause. */
const RECAP_FROM = CONTRACT + RELAX * 0.55;
const RECAP_TO = CONTRACT + RELAX + 0.14;
const RECAP_SHARE = 0.26;
/** The refilling bell brakes: this share of the stroke's push is taken back. */
const REFILL_SHARE = 0.18;
/** Speed a full contraction adds, in rib lengths a second. */
const PUSH = 1.2;
/** Drag: the glide's speed falls to 1/e in this long. */
const DRAG_TAU = 1.05;
/** Terminal sinking, rib lengths a second. */
const SINK = 0.085;
/** The breeze: the drift it gives toward the goal, rib lengths a second. */
const BREEZE = 0.3;
/** The stalk from the seed up to the hub, in rib lengths. */
export const STALK = 0.28;

export type WispMode = "roam" | "curious" | "settle" | "flee" | "land" | "perch";

export interface Wisp {
  /** The seed. */
  x: number;
  y: number;
  /** px/s */
  vx: number;
  vy: number;
  /** 0.55 (far: small, dim, slow) .. 1 (near). */
  depth: number;
  /** Rib length, CSS px. */
  size: number;
  /** Axis of the bell, radians from straight up (clockwise). */
  heading: number;
  turnV: number;
  /** Pulse phase 0..1, this cycle's period (s), and the eased rate multiplier. */
  phase: number;
  period: number;
  rate: number;
  /** Eased pulse strength, 0.25 (holding its height) .. about 1.2 (hurrying away). */
  pulse: number;
  /** How drawn-in the bell is, 0 open .. 1. */
  gather: number;
  goalX: number;
  goalY: number;
  mode: WispMode;
  /** Flee: unit direction away, strength, seconds left. */
  awayX: number;
  awayY: number;
  fleeStrength: number;
  fleeLeft: number;
  /** Skip the rest of the pause once (a reaction should start soon, never mid-stroke). */
  eager: boolean;
  /** Air pushed by a passing hand: target and eased flow, px/s. */
  gustX: number;
  gustY: number;
  flowX: number;
  flowY: number;
  /** The eased breeze toward its goal, rib lengths a second. */
  breezeX: number;
  breezeY: number;
  /** Sitting on a letter, eased 0..1 over about a second: the filaments fold down and it glows. */
  perch: number;
  /** A soft swell of light on a click, decays. */
  flash: number;
  glow: number;
  /** 0..1 fade-in after the page loads. */
  fade: number;
  /** Slow turn of the fountain around its axis. */
  spin: number;
  spinRate: number;
  sway: number;
  /** Per rib: azimuth around the axis, how wide it fans, how far it droops. */
  azimuth: Float32Array;
  fan: Float32Array;
  droop: Float32Array;
  ribs: Chain[];
  tendrils: Chain[];
  tendrilAngle: Float32Array;
}

export interface WispStyle {
  ribs: number;
  tendrils: number;
  /** Liveliness (params.drift): pulse rate and how keenly it swims. */
  drift: number;
  /** Under water: a slower pulse, longer and wavier wisps. */
  sea: boolean;
}

export interface Vec {
  x: number;
  y: number;
}

export interface Steer {
  /** Seconds since start. */
  t: number;
  random: () => number;
  /**
   * Where the hero pushes this sprite (off the title, the text, a face, the
   * edges, the others), written into `out`; about unit length when it matters.
   */
  push?: (w: Wisp, out: Vec) => void;
}

function basePeriod(style: WispStyle, random: () => number): number {
  return ((style.sea ? 3.9 : 3.3) * (0.84 + random() * 0.36)) / (0.55 + 0.45 * style.drift);
}

export function createWisp(
  at: { x: number; y: number },
  depth: number,
  size: number,
  style: WispStyle,
  random: () => number
): Wisp {
  const n = style.ribs;
  const azimuth = new Float32Array(n);
  const fan = new Float32Array(n);
  const droop = new Float32Array(n);
  const ribs: Chain[] = [];
  for (let i = 0; i < n; i++) {
    azimuth[i] = (i / n) * Math.PI * 2 + (random() - 0.5) * 0.4;
    // A few inner filaments fill the fountain; the rest make the dome.
    fan[i] = i % 5 === 2 ? 0.35 + random() * 0.3 : 0.85 + random() * 0.3;
    droop[i] = 0.9 + random() * 0.2;
    const len = size * (i % 5 === 2 ? 0.7 + random() * 0.15 : 0.86 + random() * 0.28);
    ribs.push(makeChain(RIB_NODES, len / (RIB_NODES - 1), at.x, at.y));
  }
  const tendrilAngle = new Float32Array(style.tendrils);
  for (let i = 0; i < style.tendrils; i++) {
    tendrilAngle[i] = (i / Math.max(1, style.tendrils - 1) - 0.5) * 0.8 + (random() - 0.5) * 0.15;
  }
  const tendrilLen = size * (style.sea ? 0.46 : 0.32) * (0.8 + random() * 0.4);
  return {
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    depth,
    size,
    heading: (random() - 0.5) * 0.3,
    turnV: 0,
    phase: random(),
    period: basePeriod(style, random),
    rate: 1,
    pulse: 0.4,
    gather: 0,
    goalX: at.x,
    goalY: at.y,
    mode: "roam",
    awayX: 0,
    awayY: -1,
    fleeStrength: 1,
    fleeLeft: 0,
    eager: false,
    gustX: 0,
    gustY: 0,
    flowX: 0,
    flowY: 0,
    breezeX: 0,
    breezeY: 0,
    perch: 0,
    flash: 0,
    glow: 1,
    fade: 0,
    spin: random() * Math.PI * 2,
    spinRate: (random() < 0.5 ? -1 : 1) * (0.08 + random() * 0.08),
    sway: random() * Math.PI * 2,
    azimuth,
    fan,
    droop,
    ribs,
    tendrils: Array.from({ length: style.tendrils }, () =>
      makeChain(TENDRIL_NODES, tendrilLen / (TENDRIL_NODES - 1), at.x, at.y)
    ),
    tendrilAngle,
  };
}

/** The bell over one cycle: 0 open .. 1 drawn in. Smooth (C1) everywhere. */
export function bell(phase: number): number {
  if (phase < CONTRACT) return 0.5 - 0.5 * Math.cos((Math.PI * phase) / CONTRACT);
  if (phase < CONTRACT + RELAX) return 0.5 + 0.5 * Math.cos((Math.PI * (phase - CONTRACT)) / RELAX);
  return 0;
}

/**
 * Thrust over one cycle, per unit of phase: the closing rate while it contracts
 * (area 1), a little braking while it refills, and the recapture push. Zero at
 * both ends of every part, so the acceleration never steps.
 */
export function thrust(phase: number): number {
  let f = 0;
  if (phase < CONTRACT) {
    f = (Math.PI / (2 * CONTRACT)) * Math.sin((Math.PI * phase) / CONTRACT);
  } else if (phase < CONTRACT + RELAX) {
    f = -REFILL_SHARE * (Math.PI / (2 * RELAX)) * Math.sin((Math.PI * (phase - CONTRACT)) / RELAX);
  }
  if (phase > RECAP_FROM && phase < RECAP_TO) {
    const u = (phase - RECAP_FROM) / (RECAP_TO - RECAP_FROM);
    f += (RECAP_SHARE * (1 - Math.cos(2 * Math.PI * u))) / (RECAP_TO - RECAP_FROM);
  }
  return f;
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** The hub the filaments leave from: up the stalk from the seed. */
export function hubOf(w: Wisp, out: Vec) {
  out.x = w.x + Math.sin(w.heading) * w.size * STALK;
  out.y = w.y - Math.cos(w.heading) * w.size * STALK;
}

const HUB: Vec = { x: 0, y: 0 };
const PUSHED: Vec = { x: 0, y: 0 };

function shapeRib(w: Wisp, i: number) {
  const g = w.gather;
  // Open: a fountain that rises a quarter of a rib above the hub and arches out into an
  // umbrella 1.5 rib lengths across, the seed hanging under it. Drawn in: 40% narrower and
  // taller, the filaments swept down into a cage around the seed, tips curling in under it.
  const rise = (0.38 - 0.24 * g) * w.fan[i];
  const bend = (2.45 + 0.75 * g) * w.droop[i];
  ribShape(w.ribs[i], w.azimuth[i] + w.spin, rise, bend, 1 + 0.9 * g, w.heading);
}

/** Puts every chain exactly on its rest shape (the still frame, and the first frame). */
export function settleWisp(w: Wisp, style: WispStyle) {
  w.gather = bell(w.phase) * (0.62 + 0.38 * Math.min(1, w.pulse));
  hubOf(w, HUB);
  w.ribs.forEach((rib, i) => {
    rib.x[0] = HUB.x;
    rib.y[0] = HUB.y;
    shapeRib(w, i);
    lengthsFromTargets(rib);
    snap(rib);
  });
  w.tendrils.forEach((t, i) => {
    t.x[0] = w.x;
    t.y[0] = w.y;
    tendrilShape(t, w.heading + Math.PI + w.tendrilAngle[i], i * 1.7, style.sea ? 0.5 : 0.35);
    lengthsFromTargets(t);
    snap(t);
  });
}

/** A hand passed close, or a click: swim away for a few quicker pulses, carried a little by the air. */
export function fleeFrom(w: Wisp, awayX: number, awayY: number, strength: number, gust: number) {
  w.mode = "flee";
  w.awayX = awayX;
  w.awayY = awayY;
  w.fleeStrength = strength;
  w.fleeLeft = 2.4 + 1.2 * strength;
  w.eager = true;
  w.gustX = awayX * gust;
  w.gustY = awayY * gust;
}

/**
 * Advances `dt` seconds (one 60 Hz step by default; the controller passes the
 * real frame time, so the motion is true to the clock at any refresh rate). The
 * filaments advance only when `chainSteps` > 0, covering that many 60 Hz steps
 * (fractions allowed).
 */
export function stepWisp(w: Wisp, style: WispStyle, steer: Steer, chainSteps = 1, dt = STEP_S) {
  const lively = 0.55 + 0.45 * style.drift;
  w.spin += w.spinRate * dt;
  if (w.fade < 1) w.fade = Math.min(1, w.fade + dt / 1.8);

  // ---- what it wants: a direction, a pulse strength, a pulse rate ----------
  const dx = w.goalX - w.x;
  const dy = w.goalY - w.y;
  const dist = Math.hypot(dx, dy);
  let ax = 0;
  let ay = -1;
  let want = 0.3;
  let rateT = 1;
  let lean = 32 * DEG;
  let breeze = 0;
  let turnK = 2.2;
  let turnMax = 0.62;
  if (w.mode === "flee") {
    w.fleeLeft -= dt;
    if (w.fleeLeft <= 0) w.mode = "roam";
    ax = w.awayX;
    ay = w.awayY - 0.3;
    want = 0.8 + 0.4 * w.fleeStrength;
    rateT = 1.5 + 0.5 * w.fleeStrength;
    lean = 55 * DEG;
    turnK = 5;
    turnMax = 1.7;
  } else if (w.mode === "settle") {
    // Hangs by the visitor and breathes; a soft spring keeps it there (below).
    want = 0.34;
    rateT = 0.85;
  } else if (w.mode === "perch") {
    // Sits on a letter, upright, breathing slowly; a softer spring sets it down (below).
    want = 0.3;
    rateT = 0.6;
  } else if (w.mode === "land") {
    // Comes down to a letter on the breeze, pulsing less and less as it nears.
    if (dist > 1) {
      const pull = Math.min(1, dist / (1.2 * w.size));
      ax = (dx / dist) * pull;
      ay = (dy / dist) * pull - 0.3;
      breeze = Math.max(0.35, pull) * BREEZE * 1.5;
    }
    want = clamp(0.25 + dist / (3 * w.size), 0.25, 0.8);
    lean = 40 * DEG;
  } else {
    const curious = w.mode === "curious";
    if (dist > 1) {
      const pull = Math.min(1, dist / (0.9 * w.size));
      ax = (dx / dist) * pull;
      ay = (dy / dist) * pull - 0.25;
      breeze = pull * (curious ? BREEZE * 1.4 : BREEZE * lively);
    }
    want = curious
      ? clamp(0.3 + dist / (1.7 * w.size), 0.3, 1.1)
      : clamp(0.28 + (dist / (3.2 * w.size)) * lively, 0.28, 0.92);
    rateT = curious ? 1.35 : 1;
    if (curious) {
      lean = 46 * DEG;
      turnK = 3.4;
      turnMax = 1.05;
    }
  }
  let windX = 0;
  let windY = 0;
  /** The gust is spent where the hero pushes back. */
  let calm = 1;
  if (steer.push && w.mode !== "settle" && w.mode !== "perch" && w.mode !== "land") {
    PUSHED.x = 0;
    PUSHED.y = 0;
    steer.push(w, PUSHED);
    const p = Math.hypot(PUSHED.x, PUSHED.y);
    if (p > 0.01) {
      // Fleeing, the edges and the title count for more: it never runs onto the face.
      const heed = w.mode === "flee" ? 2.5 : 1;
      ax += PUSHED.x * heed;
      ay += PUSHED.y * heed;
      calm = Math.max(0, 1 - p * 0.8);
      // The wind carries it off as well (it cannot swim down off a title under it).
      windX = PUSHED.x * BREEZE * 1.6;
      windY = PUSHED.y * BREEZE * 1.6;
      // On the title or a face: swim off it with purpose.
      if (p > 0.35) {
        want = Math.max(want, Math.min(1, 0.5 + p * 0.5));
        rateT = Math.max(rateT, 1.25);
      }
    }
  }
  let aim = Math.atan2(ax, -ay);
  if (Math.abs(aim) > lean) {
    // The bell stays more or less upright (it is a seed on the wind, not a fish): what it
    // cannot swim toward, the breeze and its own sinking do. The further down its way is,
    // the weaker it pulses.
    const beyond = Math.min(1, (Math.abs(aim) - lean) / (Math.PI / 2));
    aim = clamp(aim, -lean, lean);
    if (w.mode !== "flee") want *= 1 - 0.55 * beyond * beyond;
  }

  // ---- the pulse ------------------------------------------------------------
  const ease = 1 - Math.exp(-dt / 0.4);
  w.rate += (rateT - w.rate) * ease;
  w.pulse += (want - w.pulse) * ease;
  let dPhase = (w.rate * dt) / w.period;
  // A reaction starts soon: the open pause passes quicker (the bell is at rest, so nothing jumps).
  if (w.eager && w.phase >= RECAP_TO) dPhase *= 3;
  const f = thrust(w.phase) * (dPhase / dt);
  const contracting = w.phase < CONTRACT ? Math.sin((Math.PI * w.phase) / CONTRACT) : 0;
  w.phase += dPhase;
  if (w.phase >= 1) {
    w.phase -= 1;
    w.eager = false;
    w.period = basePeriod(style, steer.random);
  }
  // Perched, the filaments fold down around the letter and only breathe.
  w.perch += ((w.mode === "perch" ? 1 : 0) - w.perch) * (1 - Math.exp(-dt / 0.9));
  const swim = bell(w.phase) * (0.62 + 0.38 * Math.min(1, w.pulse));
  w.gather = swim + (0.62 + 0.2 * bell(w.phase) - swim) * w.perch;

  // ---- heading: eased toward the aim, most of the turning while it contracts --
  const err = wrap(aim - w.heading);
  const authority = 0.35 + 0.65 * contracting;
  w.turnV += (turnK * err * authority - 2.2 * Math.sqrt(turnK) * w.turnV) * dt;
  w.turnV = clamp(w.turnV, -turnMax, turnMax);
  w.heading = wrap(w.heading + w.turnV * dt);

  // ---- forces ---------------------------------------------------------------
  const speedK = 0.7 + 0.3 * w.depth;
  const a = PUSH * w.size * speedK * w.pulse * f;
  let accX = Math.sin(w.heading) * a;
  let accY = -Math.cos(w.heading) * a;
  // The air a hand pushes: eases in, then dies away.
  const flowEase = 1 - Math.exp(-dt / 0.14);
  w.flowX += (w.gustX - w.flowX) * flowEase;
  w.flowY += (w.gustY - w.flowY) * flowEase;
  const gustDecay = Math.exp(-dt / 0.55);
  w.gustX *= gustDecay;
  w.gustY *= gustDecay;
  accX += w.flowX * 2.2 * calm;
  accY += w.flowY * 2.2 * calm;
  // The wind carries it toward where it is going (they float like dandelion seeds), eased.
  const breezeEase = 1 - Math.exp(-dt / 0.8);
  const bx = windX + (dist > 1 ? (dx / dist) * breeze : 0);
  const by = windY + (dist > 1 ? (dy / dist) * breeze * (w.mode === "land" ? 1 : 0.8) : 0);
  w.breezeX += (bx - w.breezeX) * breezeEase;
  w.breezeY += (by - w.breezeY) * breezeEase;
  accX += (w.breezeX * w.size * speedK) / DRAG_TAU;
  accY += (w.breezeY * w.size * speedK) / DRAG_TAU;
  // A breath of wind, so a glide is never a straight line.
  accX += Math.cos(steer.t * 0.31 + w.sway) * w.size * 0.03 * lively;
  if (w.mode === "settle" || w.mode === "perch") {
    const k = w.mode === "perch" ? 1.5 : 2.4;
    accX += dx * k - 2.1 * Math.sqrt(k) * w.vx;
    accY += dy * k - 2.1 * Math.sqrt(k) * w.vy;
  } else {
    const tau = DRAG_TAU * (style.sea ? 1.15 : 1);
    accX -= w.vx / tau;
    accY -= w.vy / tau;
    accY += (SINK * w.size * speedK) / tau;
  }
  w.vx += accX * dt;
  w.vy += accY * dt;
  w.x += w.vx * dt;
  w.y += w.vy * dt;

  // Light breathes with the bell; a little brighter by the visitor.
  w.flash *= Math.exp(-dt / 0.7);
  const glowT = 0.88 + 0.3 * w.gather + (w.mode === "settle" ? 0.3 : 0) + 0.5 * w.flash + 0.55 * w.perch;
  w.glow += (glowT - w.glow) * (1 - Math.exp(-dt / 0.27));

  if (chainSteps <= 0) return;
  hubOf(w, HUB);
  for (let i = 0; i < w.ribs.length; i++) {
    const rib = w.ribs[i];
    rib.x[0] = HUB.x;
    rib.y[0] = HUB.y;
    shapeRib(w, i);
    lengthsFromTargets(rib);
    relax(rib, 0.86, 0.38, 0.07, chainSteps);
  }
  const amp = style.sea ? 0.5 : 0.35;
  const waveRate = style.sea ? 0.9 : 1.3;
  for (let i = 0; i < w.tendrils.length; i++) {
    const t = w.tendrils[i];
    t.x[0] = w.x;
    t.y[0] = w.y;
    tendrilShape(t, w.heading + Math.PI + w.tendrilAngle[i], steer.t * waveRate + i * 1.7 + w.sway, amp);
    lengthsFromTargets(t);
    relax(t, 0.9, 0.14, 0.04, chainSteps);
  }
}

/** Moves the whole sprite, filaments included (scroll lag). */
export function shiftWisp(w: Wisp, dx: number, dy: number) {
  w.x += dx;
  w.y += dy;
  for (const c of w.ribs) shiftChain(c, dx, dy);
  for (const c of w.tendrils) shiftChain(c, dx, dy);
}

/** Is rib `i` on the front of the fountain (facing the viewer)? */
export function ribFacing(w: Wisp, i: number): number {
  return Math.cos(w.azimuth[i] + w.spin);
}
