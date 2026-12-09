/**
 * How the feather moves: a falling-leaf see-saw riding on a parcel of air.
 *
 * Two parts, added together:
 * - The CARRIER is a point that the air moves. It relaxes toward the local air
 *   velocity plus a slow terminal fall (high drag: a feather has almost no
 *   inertia), so the pointer, a click, a scroll or an updraft move it by
 *   changing the air, never by teleporting it.
 * - The SWING is the see-saw: the feather hangs from the carrier like a
 *   pendulum bob, so it slides down and sideways through the bottom of each
 *   arc, rises a little at each end, hangs there (the phase slows near the
 *   ends: the stall), tips, and slides back. Each swing draws its own length
 *   (1.4-2.2 s) and width. The tilt is the arc's tangent with a phase LEAD (the
 *   angle turns before the slide does), followed by a soft spring, so it
 *   overshoots a touch when it tips.
 *
 * About once a minute it stops taking updrafts, drifts to its landing spot,
 * touches down, rocks twice and lies still; then a breath of wind lifts it.
 *
 * Pure: time, pointer and layout come in as arguments; randomness comes from
 * the seeded `rng`, so tests can replay a fall.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface FeatherScene {
  width: number;
  height: number;
  /** Where the carrier likes to be (canvas px); soft walls push it back in. */
  roam: Box;
  /** The feather's centre y when it lies on the ground. */
  groundY: number;
  /** Where it heads when it comes down to land. */
  landX: number;
  /** Kept clear (the face in the backdrop). */
  face: Circle | null;
  /** The title column (logo, meta, buttons): it may pass over, never linger. */
  keepOut?: readonly Box[];
  /** Feather length, CSS px. */
  length: number;
  /** Side-to-side width of one swing, px. */
  swingMin: number;
  swingMax: number;
  /** Terminal fall speed in still air, px/s. */
  fall: number;
}

export interface FeatherTraits {
  /** Time aloft before it comes down to land, ms. */
  landEveryMs: number;
  /** Multiplies how often an updraft lifts it (0 = only to keep it off the ground). */
  gusts: number;
}

export type Mode = "fly" | "settle" | "rest" | "away";

/** The pointer or finger as wind: where it is and how fast it moves. */
export interface PointerAir {
  x: number;
  y: number;
  /** Smoothed velocity, px/s. */
  vx: number;
  vy: number;
  /** performance.now() of the last move. */
  movedAt: number;
}

interface Updraft {
  start: number;
  dur: number;
  /** Peak upward air speed, px/s. */
  rise: number;
  /** Sideways swirl speed, px/s, and its turns over the updraft. */
  swirl: number;
  turns: number;
  dir: 1 | -1;
}

export interface Feather {
  mode: Mode;
  /** Carrier position and velocity. */
  cx: number;
  cy: number;
  cvx: number;
  cvy: number;
  /** Swing oscillator: phase (rad), half-period (s), pendulum radius (px) and its target. */
  phase: number;
  halfPeriod: number;
  radius: number;
  radiusTarget: number;
  /** 0..1: how much of the swing shows (wind, updrafts and the ground damp it). */
  amp: number;
  /** Drawn centre. */
  x: number;
  y: number;
  /** In-plane angle (rad, canvas: positive = clockwise) and its spin. */
  tilt: number;
  tiltV: number;
  /** Turn about the long axis (shows the vane edge-on) and about the vertical (foreshortens the length). */
  roll: number;
  yaw: number;
  yawV: number;
  /** Time aloft since the last lift-off, ms. */
  flightMs: number;
  /** flightMs at which it stops taking updrafts and comes down. */
  landAt: number;
  nextUpdraft: number;
  updraft: Updraft | null;
  /** Until then the soft walls are off (it was blown or scrolled away). */
  freeUntil: number;
  settleAt: number;
  restUntil: number;
  /** Tilt at touchdown and the tilt it comes to rest at. */
  tilt0: number;
  restTilt: number;
  awayAt: number;
  /** Rising air from scrolling down (px/s, negative = up); it dies away over a second or two. */
  lift: number;
  /** Simulation clock, s (drives the flutter and the ambient breeze). */
  t: number;
}

/** Pendulum half-angle of a swing: wide enough to rise visibly at the ends. */
const SWING_ANGLE = 0.85;
/** How far the ends rise, relative to a true pendulum. */
const END_RISE = 0.85;
/** The tilt turns this far (rad of phase) ahead of the slide. */
const TILT_LEAD = 0.38;
/** Air drag on the carrier, 1/s. */
const DRAG = 2.4;
/** Swing length range, s (one slide from one side to the other). */
export const HALF_PERIOD_MIN = 1.4;
export const HALF_PERIOD_MAX = 2.2;
/** Settle: touchdown to lying still, ms; then it lies this long. */
export const SETTLE_MS = 1300;
export const REST_MS = 4000;

export type Rng = () => number;

/** Mulberry32: small, fast, seedable. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function radiusFor(width: number): number {
  return width / (2 * Math.sin(SWING_ANGLE));
}

function pickSwing(f: Feather, scene: FeatherScene, rng: Rng): void {
  f.halfPeriod = lerp(HALF_PERIOD_MIN, HALF_PERIOD_MAX, rng());
  f.radiusTarget = radiusFor(lerp(scene.swingMin, scene.swingMax, rng()));
}

function scheduleLanding(f: Feather, traits: FeatherTraits, rng: Rng): void {
  f.landAt = traits.landEveryMs * lerp(0.8, 1.15, rng());
}

function scheduleUpdraft(f: Feather, traits: FeatherTraits, rng: Rng): void {
  f.nextUpdraft = traits.gusts > 0 ? f.flightMs + lerp(9000, 15000, rng()) / traits.gusts : Number.POSITIVE_INFINITY;
}

/** A new feather, mid-swing in the upper part of the roam area. */
export function createFeather(scene: FeatherScene, traits: FeatherTraits, rng: Rng, now: number): Feather {
  const r = scene.roam;
  const f: Feather = {
    mode: "fly",
    // Starts high in the seam beside the title, already falling.
    cx: r.left + r.width * lerp(0.6, 0.85, rng()),
    cy: r.top + r.height * lerp(0.04, 0.14, rng()),
    cvx: 0,
    cvy: scene.fall,
    phase: lerp(-0.6, 0.6, rng()),
    halfPeriod: 1.8,
    radius: 0,
    radiusTarget: 0,
    amp: 1,
    x: 0,
    y: 0,
    tilt: 0,
    tiltV: 0,
    roll: 0.5,
    yaw: 0,
    yawV: 0,
    flightMs: 0,
    landAt: 0,
    nextUpdraft: 0,
    updraft: null,
    freeUntil: 0,
    settleAt: 0,
    restUntil: 0,
    tilt0: 0,
    restTilt: 0,
    awayAt: 0,
    lift: 0,
    t: rng() * 100,
  };
  pickSwing(f, scene, rng);
  f.radius = f.radiusTarget;
  scheduleLanding(f, traits, rng);
  scheduleUpdraft(f, traits, rng);
  // Already falling when the page opens: start some way into the flight.
  f.flightMs = traits.landEveryMs * lerp(0.05, 0.25, rng());
  f.landAt = Math.max(f.landAt, f.flightMs + 15000);
  f.nextUpdraft = f.flightMs + (f.nextUpdraft - 0) * 0.6;
  placeOnSwing(f);
  f.tilt = tiltTarget(f);
  void now;
  return f;
}

/** The swing's offset from the carrier at the current phase. */
function swingOffset(f: Feather): { sx: number; sy: number; phi: number } {
  const phi = SWING_ANGLE * Math.sin(f.phase);
  const r = f.radius * f.amp;
  return { sx: r * Math.sin(phi), sy: -r * (1 - Math.cos(phi)) * END_RISE, phi };
}

function placeOnSwing(f: Feather): void {
  const { sx, sy } = swingOffset(f);
  f.x = f.cx + sx;
  f.y = f.cy + sy;
}

function tiltTarget(f: Feather): number {
  // The arc's tangent (right end up at the right end of the swing), leading the slide.
  const lead = -SWING_ANGLE * 0.62 * Math.sin(f.phase + TILT_LEAD) * f.amp;
  // Carried sideways by the air, it leans into the motion.
  const lean = clamp(f.cvx / 620, -0.4, 0.4);
  return lead + lean;
}

/** The pointer as air at (x, y): a push along its motion, and a column that holds the feather up. */
export function pointerWind(
  p: PointerAir | null,
  x: number,
  y: number,
  now: number,
  scene: FeatherScene,
  phone: boolean
): { ax: number; ay: number; push: number } {
  if (!p) return { ax: 0, ay: 0, push: 0 };
  const age = now - p.movedAt;
  if (age > 1400) return { ax: 0, ay: 0, push: 0 };
  const dx = x - p.x;
  const dy = p.y - y; // > 0: the pointer is below the feather
  const reach = phone ? 140 : 170;
  const d2 = dx * dx + (y - p.y) * (y - p.y);
  // A moving pointer pushes along its own direction, by its speed.
  const fresh = Math.exp(-age / 110);
  const near = Math.exp(-d2 / (reach * reach));
  let ax = p.vx * 0.55 * fresh * near;
  let ay = p.vy * 0.55 * fresh * near;
  const m = Math.hypot(ax, ay);
  if (m > 720) {
    ax *= 720 / m;
    ay *= 720 / m;
  }
  const push = Math.hypot(ax, ay);
  // A slow pointer just below is a column of rising air: it can keep the feather up.
  const alive = 1 - age / 1400;
  const column =
    alive * Math.exp(-(dx * dx) / (130 * 130)) * smooth(4, 40, dy) * (1 - smooth(150, 230, dy));
  // It holds the feather up and lifts it a little, never out over the top of the hero.
  ay -= (scene.fall + 40 * lerp(0.3, 1, smooth(scene.roam.top - 30, scene.roam.top + 90, y))) * column;
  ax += clamp(-dx * 1.1, -70, 70) * column;
  return { ax, ay, push };
}

/** Lift off the ground on a breath of wind (end of a rest, or the visitor's wind). */
export function liftOff(f: Feather, now: number, scene: FeatherScene, traits: FeatherTraits, rng: Rng, kick = 0): void {
  const dir: 1 | -1 = f.x > scene.roam.left + scene.roam.width / 2 ? -1 : 1;
  f.mode = "fly";
  f.flightMs = 0;
  scheduleLanding(f, traits, rng);
  scheduleUpdraft(f, traits, rng);
  f.nextUpdraft = Math.max(f.nextUpdraft, 5000);
  const target = scene.roam.top + scene.roam.height * lerp(0.3, 0.45, rng());
  const dur = 3400;
  const climb = Math.max(60, scene.groundY - target);
  f.updraft = { start: now, dur, rise: climb / (0.62 * (dur / 1000)) + scene.fall * 0.5, swirl: 40, turns: 0.75, dir };
  f.cvy = Math.min(f.cvy, -40 - kick * 0.4);
  f.cvx += dir * 30;
  f.yawV += dir * 1.2;
  f.amp = 0.2;
  // Start the swing from the side it is lying toward, so the first slide is smooth.
  f.phase = 0;
  pickSwing(f, scene, rng);
}

/** A click or tap: a puff of air from (px, py). */
export function puff(
  f: Feather,
  now: number,
  px: number,
  py: number,
  scene: FeatherScene,
  traits: FeatherTraits,
  rng: Rng,
  phone: boolean
): number {
  if (f.mode === "away") return 0;
  const dx = f.x - px;
  const dy = f.y - py;
  const d = Math.hypot(dx, dy);
  const reach = phone ? 120 : 200;
  const s = (phone ? 300 : 420) * Math.exp(-(d * d) / (reach * reach));
  if (s < 12) return 0;
  // Away from the puff, biased upward (air from a puff spreads and rises).
  let ux = d > 1 ? dx / d : 0;
  let uy = d > 1 ? dy / d : -1;
  uy -= 0.35;
  const n = Math.hypot(ux, uy) || 1;
  ux /= n;
  uy /= n;
  if (f.mode === "rest" || f.mode === "settle") liftOff(f, now, scene, traits, rng, s);
  f.cvx += ux * s;
  f.cvy += uy * s;
  const side = dx >= 0 ? 1 : -1;
  f.tiltV += side * s * 0.018;
  f.yawV += side * s * 0.012;
  f.amp *= 1 - 0.5 * (s / 420);
  if (s > 90) f.freeUntil = Math.max(f.freeUntil, now + 1800);
  return s;
}

/**
 * Scroll since the last frame (px, + = down). Scrolling down sends it up and
 * away, as in the film's last shot; scrolling back up lets it sink a little.
 */
export function scrollWind(
  f: Feather,
  now: number,
  dy: number,
  scene: FeatherScene,
  traits: FeatherTraits,
  rng: Rng
): void {
  if (dy === 0 || f.mode === "away") return;
  if (dy > 0) {
    if (f.mode !== "fly") {
      if (dy < 6) return;
      liftOff(f, now, scene, traits, rng, 0);
      f.updraft = null;
    }
    // Not a shove: the air itself starts rising, and keeps rising for a while.
    const k = Math.min(dy, 140);
    f.lift = Math.max(-460, f.lift - k * 2.4);
    f.cvy -= k * 0.5;
    f.cvx += (f.cvx >= 0 ? 1 : -1) * k * 0.2;
    f.yawV += k * 0.005;
    f.freeUntil = Math.max(f.freeUntil, now + 3200);
  } else if (f.mode === "fly") {
    f.lift = Math.min(0, f.lift + Math.min(-dy, 120) * 2);
    f.cvy += Math.min(-dy, 120) * 0.4;
  }
}

/** Back in from above the hero (after it was blown or scrolled away). */
export function reenter(f: Feather, now: number, scene: FeatherScene, rng: Rng): void {
  const r = scene.roam;
  f.mode = "fly";
  f.cx = r.left + r.width * lerp(0.2, 0.75, rng());
  f.cy = -scene.length * 0.9;
  f.cvx = 0;
  f.cvy = scene.fall * 2.5;
  f.updraft = null;
  f.lift = 0;
  f.amp = 0.6;
  f.freeUntil = 0;
  f.yawV = (rng() - 0.5) * 2;
  placeOnSwing(f);
  void now;
}

/** One simulation step. `dt` in s, `now` in ms. */
export function stepFeather(
  f: Feather,
  dt: number,
  now: number,
  scene: FeatherScene,
  traits: FeatherTraits,
  rng: Rng,
  pointer: PointerAir | null,
  phone: boolean
): void {
  f.t += dt;
  if (f.mode === "away") return;
  if (f.mode === "rest") {
    // The visitor's wind can lift it early; otherwise it waits out the rest.
    const w = pointerWind(pointer, f.x, f.y, now, scene, phone);
    if (w.push > 140 || w.ay < -(scene.fall + 25)) {
      liftOff(f, now, scene, traits, rng, w.push);
      f.cvx += w.ax * 0.5;
    } else if (now >= f.restUntil) {
      liftOff(f, now, scene, traits, rng);
    } else return;
  }
  if (f.mode === "settle") {
    stepSettle(f, dt, now);
    return;
  }
  stepFly(f, dt, now, scene, traits, rng, pointer, phone);
}

function stepSettle(f: Feather, dt: number, now: number): void {
  const t = (now - f.settleAt) / 1000;
  // Two small rocks on the ground, dying out.
  f.tilt = f.restTilt + (f.tilt0 - f.restTilt) * Math.exp(-t / 0.42) * Math.cos((2 * Math.PI * t) / 0.62);
  f.tiltV = 0;
  f.cx += f.cvx * dt;
  f.cvx *= Math.exp(-7 * dt);
  f.x = f.cx;
  f.roll = lerp(f.roll, 0.95, 1 - Math.exp(-5 * dt));
  // Swing round to lie broadside, the nearer way.
  const flat = Math.round(f.yaw / Math.PI) * Math.PI;
  f.yaw = lerp(f.yaw, flat, 1 - Math.exp(-4 * dt));
  f.yawV = 0;
  if (now - f.settleAt >= SETTLE_MS) {
    f.mode = "rest";
    f.tilt = f.restTilt;
    f.restUntil = now + REST_MS;
  }
}

function stepFly(
  f: Feather,
  dt: number,
  now: number,
  scene: FeatherScene,
  traits: FeatherTraits,
  rng: Rng,
  pointer: PointerAir | null,
  phone: boolean
): void {
  f.flightMs += dt * 1000;
  const landing = f.flightMs >= f.landAt;
  const r = scene.roam;
  const h = scene.height;

  // ---- updrafts: a slow spiral up about a third of the hero ----
  if (!f.updraft && !landing) {
    const low = f.cy > r.top + r.height * 0.45;
    const nearGround = f.cy > scene.groundY - Math.min(h * 0.14, r.height * 0.3);
    if ((low && f.flightMs >= f.nextUpdraft) || nearGround) {
      const dur = lerp(3200, 4400, rng());
      const climb = Math.min(h / 3, r.height * 0.6);
      f.updraft = {
        start: now,
        dur,
        rise: climb / (0.62 * (dur / 1000)) + scene.fall * 0.55,
        swirl: lerp(40, 65, rng()),
        turns: lerp(1, 1.5, rng()),
        dir: rng() < 0.5 ? -1 : 1,
      };
      scheduleUpdraft(f, traits, rng);
    }
  }

  // ---- the air at the feather ----
  let ax = 11 * Math.sin(0.11 * f.t + 1.3) + 6 * Math.sin(0.27 * f.t + 0.4);
  let ay = 5 * Math.sin(0.19 * f.t);
  let calm = 1;
  const up = f.updraft;
  if (up) {
    const u = (now - up.start) / up.dur;
    if (u >= 1) f.updraft = null;
    else {
      // Fades out early if it is already high.
      const high = smooth(r.top + r.height * 0.05, r.top + r.height * 0.25, f.cy);
      const e = Math.pow(Math.sin(Math.PI * u), 1.2) * high;
      ay -= up.rise * e;
      ax += up.dir * up.swirl * Math.sin(2 * Math.PI * up.turns * u) * e;
      f.yawV += up.dir * 2.6 * e * dt * 3;
      calm *= 1 - 0.65 * e;
    }
  }
  if (f.lift < -1) {
    ay += f.lift;
    ax += 0.12 * f.lift * Math.sin(1.7 * f.t);
    calm *= 1 / (1 + -f.lift / 140);
    f.lift *= Math.exp(-dt / 1.5);
  } else f.lift = 0;
  const w = pointerWind(pointer, f.x, f.y, now, scene, phone);
  ax += w.ax;
  ay += w.ay;
  calm *= 1 / (1 + w.push / 160);
  if (w.push > 60) f.yawV += (w.ax >= 0 ? 1 : -1) * w.push * 0.0025 * dt * 4;
  // A real gust may blow it out of its sky; a gentle hand never does.
  if (w.push > 240) f.freeUntil = Math.max(f.freeUntil, now + 900);

  // Soft walls keep it in its sky unless it was blown or scrolled out.
  if (now >= f.freeUntil) {
    const k = 0.9;
    if (f.cx < r.left) ax += Math.min(120, k * (r.left - f.cx));
    else if (f.cx > r.left + r.width) ax -= Math.min(120, k * (f.cx - r.left - r.width));
    if (f.cy < r.top) ay += Math.min(120, k * (r.top - f.cy));
  }
  // Never lingers on the face.
  if (scene.face) {
    const dx = f.x - scene.face.x;
    const dy = f.y - scene.face.y;
    const d = Math.hypot(dx, dy);
    if (d < scene.face.r && d > 0.5) {
      const s = 170 * (1 - d / scene.face.r);
      ax += (dx / d) * s;
      ay += (dy / d) * s;
    }
  }
  // Passing over the title is fine; staying on it is not: it drifts off toward the seam.
  for (const b of scene.keepOut ?? []) {
    const pad = 14;
    if (f.x < b.left - pad || f.x > b.left + b.width + pad || f.y < b.top - pad || f.y > b.top + b.height + pad) continue;
    const toRight = b.left + b.width + pad - f.x;
    const toLeft = f.x - (b.left - pad);
    const dir = toRight < toLeft * 2.2 ? 1 : -1;
    ax += dir * (90 + 0.9 * Math.min(toRight, toLeft * 2.2));
  }
  if (landing) ax += clamp((scene.landX - f.cx) * 0.35, -38, 38);

  // An air cushion near the ground: it slows and flattens out.
  const gap = scene.groundY - f.cy;
  const cushion = smooth(0, 90, gap);
  const fall = scene.fall * lerp(0.45, 1, cushion);
  calm *= lerp(0.15, 1, cushion);

  const k = 1 - Math.exp(-DRAG * dt);
  f.cvx += (ax - f.cvx) * k;
  f.cvy += (ay + fall - f.cvy) * k;
  f.cx += f.cvx * dt;
  f.cy += f.cvy * dt;

  // ---- the see-saw ----
  f.amp += (calm - f.amp) * (1 - Math.exp(-2.2 * dt));
  f.radius += (f.radiusTarget - f.radius) * (1 - Math.exp(-1.4 * dt));
  const before = Math.floor((f.phase - Math.PI / 2) / Math.PI);
  // Lingers at the ends (the stall), quick through the bottom of the arc.
  const omega = Math.PI / f.halfPeriod;
  f.phase += ((omega * (0.6 + 0.4 * Math.abs(Math.cos(f.phase)))) / 0.8546) * dt;
  if (Math.floor((f.phase - Math.PI / 2) / Math.PI) !== before) pickSwing(f, scene, rng);
  if (f.phase > 1e4) f.phase -= 2 * Math.PI * 1000;

  // Tilt: a soft spring after the leading target, so it overshoots a little when it tips.
  const kt = 42;
  f.tiltV += (kt * (tiltTarget(f) - f.tilt) - 6.5 * f.tiltV) * dt;
  f.tilt += f.tiltV * dt;
  // Edge-on through the glide, face-on as it tips at the ends.
  const c = Math.cos(f.phase);
  const rollTarget = lerp(0.35, 0.25 + 0.55 * c * c, f.amp);
  f.roll += (rollTarget - f.roll) * (1 - Math.exp(-6 * dt));
  // Yaw spins with the air and slowly settles broadside (either face).
  f.yawV += -Math.sin(2 * f.yaw) * 1.1 * dt;
  f.yawV *= Math.exp(-0.9 * dt);
  f.yaw += f.yawV * dt;
  if (Math.abs(f.yaw) > 1e3) f.yaw %= 2 * Math.PI;

  placeOnSwing(f);
  if (f.y > scene.groundY) f.y = scene.groundY;

  // Touchdown.
  if (f.cy >= scene.groundY && f.cvy >= 0) {
    f.cy = scene.groundY;
    f.y = scene.groundY;
    f.x = f.cx;
    f.mode = "settle";
    f.settleAt = now;
    f.tilt0 = clamp(f.tilt, -0.45, 0.45);
    if (Math.abs(f.tilt0) < 0.18) f.tilt0 = (f.tilt0 >= 0 ? 1 : -1) * 0.18;
    f.restTilt = lerp(-0.07, 0.07, rng());
    f.cvy = 0;
    f.updraft = null;
    return;
  }

  // Gone: off the top or a side.
  const off = scene.length;
  if ((f.y < -off && f.cvy < 0) || f.y < -3 * off || f.x < -off || f.x > scene.width + off) {
    f.mode = "away";
    f.awayAt = now;
  }
}

/** What to draw: centre, angle, scales (negative = mirrored), and the ground shadow. */
export interface Pose {
  x: number;
  y: number;
  angle: number;
  /** Length scale (yaw) and width scale (roll); a negative width shows the underside. */
  sx: number;
  sy: number;
  /** 0..1 opacity of the soft shadow on the ground. */
  shadow: number;
}

export function featherPose(f: Feather, scene: FeatherScene): Pose {
  const flutter =
    f.mode === "fly" ? (0.03 * Math.sin(7.3 * f.t) + 0.02 * Math.sin(11.7 * f.t + 1.1)) * (0.4 + 0.6 * f.amp) : 0;
  let sx = Math.cos(f.yaw);
  if (Math.abs(sx) < 0.2) sx = sx >= 0 ? 0.2 : -0.2;
  const sy = Math.cos(f.roll + (f.mode === "fly" ? 0.06 * Math.sin(5.1 * f.t) : 0));
  const gap = scene.groundY - f.y;
  const shadow = f.mode === "fly" ? 1 - smooth(0, 70, gap) : 1;
  return { x: f.x, y: f.y, angle: f.tilt + flutter, sx, sy, shadow };
}

/** Reduced motion and the governor's still: lying at the landing spot. */
export function restingFeather(scene: FeatherScene, traits: FeatherTraits, rng: Rng, now: number): Feather {
  const f = createFeather(scene, traits, rng, now);
  f.mode = "rest";
  f.cx = f.x = scene.landX;
  f.cy = f.y = scene.groundY;
  f.tilt = f.restTilt = -0.04;
  f.roll = 0.95;
  f.yaw = 0;
  f.amp = 0;
  f.restUntil = Number.POSITIVE_INFINITY;
  return f;
}

/** Running the loop does nothing visible (lying still, or gone). */
export function isIdle(f: Feather): boolean {
  return f.mode === "rest" || f.mode === "away";
}
