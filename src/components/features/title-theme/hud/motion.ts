/**
 * JARVIS's HUD, the motion: pure state and stepping, no DOM.
 *
 * - At rest it scans at a spot of the empty left; every 10 to 15 s it glides to
 *   another spot on an underdamped spring (a small overshoot, then it settles).
 * - The pointer: it tracks it on a near-critical spring (~250 ms behind). When
 *   the pointer rests 400 ms it locks on (rings snap to a tight stack in 120 ms,
 *   brackets close, one pulse). Over a real control it locks onto that control's
 *   box. Moving again releases.
 * - A touch (phone) locks onto whatever was touched, for a while.
 * - A click pings one ring out from the lock.
 * - Scroll tilts the horizon with scroll speed; leaving the hero powers it down
 *   (rings collapse to a line and blink out), coming back boots it.
 */

import type { HudControl, HudScene, Pt } from "./layout";

export type Rng = () => number;

/** Mulberry32: a small seeded generator (the same scene every visit with a fixed seed). */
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

export const BOOT_MS = 800;
export const DOWN_MS = 620;
export const REST_LOCK_MS = 400;
/** Hovering a control this long frames it (a pass over it does not). */
export const CONTROL_LOCK_MS = 70;
const LOCK_IN_MS = 120;
const LOCK_OUT_MS = 220;
const CTRL_MS = 160;
/** A touched target stays locked this long. */
export const TOUCH_HOLD_MS = 7000;
export const PULSE_MS = { lock: 340, ping: 820 } as const;
/** The rings' periods, seconds (signs = directions). */
export const RING_PERIODS = [9, -14, 22] as const;

/** Spring tunings: [angular frequency rad/s, damping ratio]. */
export const SPRINGS = {
  /** Tracking the pointer: fast start, soft settle, ~250 ms behind a moving target. */
  track: [8.5, 0.9],
  /** Onto a control: quicker, no overshoot. */
  ctrl: [12, 0.95],
  /** Gliding to another spot: slow, a small overshoot. */
  glide: [3.4, 0.62],
} as const;
type SpringKind = keyof typeof SPRINGS;

export type Power = "boot" | "on" | "down" | "off";

export interface Pulse {
  kind: "lock" | "ping";
  at: number;
  x: number;
  y: number;
}

export interface HudPointer {
  x: number;
  y: number;
  movedAt: number;
  /** The control under it, and since when. */
  ctrl: HudControl | null;
  ctrlAt: number;
}

export interface HudTouch {
  x: number;
  y: number;
  ctrl: HudControl | null;
  at: number;
}

export interface HudInput {
  pointer: HudPointer | null;
  touch: HudTouch | null;
}

export interface Hud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  spring: SpringKind;
  /** Index of the spot it scans at. */
  spot: number;
  nextGlideAt: number;
  /** 0..1: how far the rings have snapped into the tight stack. */
  lock: number;
  lockOn: boolean;
  /** The control being framed (kept while the frame lets go). */
  ctrl: HudControl | null;
  /** 0..1: how far the brackets frame `ctrl`. */
  ctrlT: number;
  /** The bracket box relative to the centre: offset and half sizes (smoothed). */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  /** Horizon tilt (radians), its spin, and where scroll speed wants it. */
  tilt: number;
  tiltV: number;
  tiltGoal: number;
  power: Power;
  powerAt: number;
  pulses: Pulse[];
  lastPingAt: number;
  /** When the current lock began (the target panel's bar fills from here). */
  lockedAt: number;
  /** 0..1: the arc reactor's charge. A blast drains it; it recharges. */
  reactor: number;
  /** Was the visitor driving it last frame (pointer or touch)? */
  driven: boolean;
  /** A repulsor blast in flight (a click while locked on), or null. */
  blast: Blast | null;
}

/** A repulsor blast at a locked target (layer space). `seed` scatters its sparks. */
export interface Blast {
  at: number;
  x: number;
  y: number;
  seed: number;
}

/** The arc reactor: where it rests, what a blast costs, the floor, the recharge per second. */
export const REACTOR = { full: 0.87, perBlast: 0.14, floor: 0.15, recharge: 0.05 } as const;

/** The blast's beats, ms from the click: charge, the beam reaching the target, the beam gone, the end. */
export const BLAST = { charge: 150, hit: 210, beamEnd: 340, end: 620 } as const;

/** Where a blast is at `age` ms: each part 0..1 (0 = not started or over). */
export function blastPhase(age: number): { charge: number; head: number; tail: number; impact: number } {
  const c01 = (v: number) => Math.min(1, Math.max(0, v));
  return {
    charge: age < BLAST.hit ? c01(age / BLAST.charge) : 0,
    head: c01((age - BLAST.charge) / (BLAST.hit - BLAST.charge)),
    tail: c01((age - (BLAST.hit + 30)) / (BLAST.beamEnd - BLAST.hit - 30)),
    impact: age >= BLAST.hit && age < BLAST.end ? (age - BLAST.hit) / (BLAST.end - BLAST.hit) : 0,
  };
}

/** Locked on: rested on a point, or framing a control. */
export function isTargeted(h: Hud): boolean {
  return h.power === "on" && ((h.lockOn && h.lock > 0.6) || (h.ctrl !== null && h.ctrlT > 0.6));
}

/**
 * A click or tap. Locked on (or a tap, which targets what it touches): a repulsor
 * blast at the target. Otherwise the ring ping. Returns what fired, or null.
 */
export function fire(h: Hud, now: number, tap: Pt | null, seed: number): "blast" | "ping" | null {
  if (h.power !== "on") return null;
  if (h.blast && now - h.blast.at < BLAST.end - 180) return null;
  let target: Pt | null = tap;
  if (!target && isTargeted(h)) {
    const c = h.ctrl && h.ctrlT > 0.6 ? h.ctrl : null;
    target = c ? { x: c.left + c.width / 2, y: c.top + c.height / 2 } : { x: h.tx, y: h.ty };
  }
  if (!target) return ping(h, now) ? "ping" : null;
  h.blast = { at: now, x: target.x, y: target.y, seed: seed >>> 0 };
  h.reactor = Math.max(REACTOR.floor, h.reactor - REACTOR.perBlast);
  h.lastPingAt = now;
  return "blast";
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function dwellMs(rng: Rng, glideEvery: number): number {
  return glideEvery * 1000 * (1 + 0.5 * rng());
}

export function createHud(scene: HudScene, now: number, rng: Rng, glideEvery: number, boot = true): Hud {
  const { home, R } = scene;
  return {
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    tx: home.x,
    ty: home.y,
    spring: "glide",
    spot: Math.max(0, scene.spots.findIndex((s) => Math.hypot(s.x - home.x, s.y - home.y) < 4)),
    nextGlideAt: now + BOOT_MS + dwellMs(rng, glideEvery),
    lock: 0,
    lockOn: false,
    ctrl: null,
    ctrlT: 0,
    bx: 0,
    by: 0,
    bw: 1.32 * R,
    bh: 1.32 * R,
    tilt: 0,
    tiltV: 0,
    tiltGoal: 0,
    power: boot ? "boot" : "on",
    powerAt: now,
    pulses: [],
    lastPingAt: -1e9,
    driven: false,
    blast: null,
    lockedAt: 0,
    reactor: REACTOR.full,
  };
}

/** Picks the next spot: a different one, preferably a real move away (seeded). */
export function pickSpot(spots: readonly Pt[], current: number, x: number, y: number, minDist: number, rng: Rng): number {
  if (spots.length < 2) return 0;
  const far = spots.map((s, i) => i).filter((i) => i !== current && Math.hypot(spots[i].x - x, spots[i].y - y) >= minDist);
  const pool = far.length ? far : spots.map((_, i) => i).filter((i) => i !== current);
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function nearestSpot(spots: readonly Pt[], x: number, y: number): number {
  let best = 0;
  let d = Infinity;
  spots.forEach((s, i) => {
    const e = Math.hypot(s.x - x, s.y - y);
    if (e < d) {
      d = e;
      best = i;
    }
  });
  return best;
}

/** One damped-spring step (semi-implicit Euler, sub-stepped for stability). */
export function springStep(
  p: { x: number; y: number; vx: number; vy: number },
  tx: number,
  ty: number,
  omega: number,
  zeta: number,
  dt: number
): void {
  const n = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    p.vx += (omega * omega * (tx - p.x) - 2 * zeta * omega * p.vx) * h;
    p.vy += (omega * omega * (ty - p.y) - 2 * zeta * omega * p.vy) * h;
    p.x += p.vx * h;
    p.y += p.vy * h;
  }
}

function approach(v: number, target: number, ratePerSec: number, dt: number): number {
  const step = ratePerSec * dt;
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

/** Visitor intent this frame: where to go, whether to lock, onto which control. */
interface Intent {
  x: number;
  y: number;
  spring: SpringKind;
  lock: boolean;
  ctrl: HudControl | null;
}

function intent(now: number, scene: HudScene, input: HudInput): Intent | null {
  const b = scene.bounds;
  const p = input.pointer;
  if (p) {
    if (p.ctrl && now - p.ctrlAt >= CONTROL_LOCK_MS) {
      return { x: p.ctrl.left + p.ctrl.width / 2, y: p.ctrl.top + p.ctrl.height / 2, spring: "ctrl", lock: true, ctrl: p.ctrl };
    }
    const x = clamp(p.x, b.left, b.right);
    const y = clamp(p.y, b.top, b.bottom);
    return { x, y, spring: "track", lock: now - p.movedAt >= REST_LOCK_MS, ctrl: null };
  }
  const t = input.touch;
  if (t && now - t.at < TOUCH_HOLD_MS) {
    if (t.ctrl) {
      return { x: t.ctrl.left + t.ctrl.width / 2, y: t.ctrl.top + t.ctrl.height / 2, spring: "ctrl", lock: true, ctrl: t.ctrl };
    }
    return { x: clamp(t.x, b.left, b.right), y: clamp(t.y, b.top, b.bottom), spring: "track", lock: now - t.at > 260, ctrl: null };
  }
  return null;
}

export function addPulse(h: Hud, kind: Pulse["kind"], now: number): void {
  h.pulses.push({ kind, at: now, x: h.x, y: h.y });
  if (h.pulses.length > 6) h.pulses.shift();
}

/** A click or tap: one ring pings out from the lock, or from `at` (a tap), rate-limited. True if it pinged. */
export function ping(h: Hud, now: number, at?: Pt): boolean {
  if (h.power !== "on" || now - h.lastPingAt < 280) return false;
  h.lastPingAt = now;
  addPulse(h, "ping", now);
  if (at) {
    const p = h.pulses[h.pulses.length - 1];
    p.x = at.x;
    p.y = at.y;
  }
  return true;
}

/** Largest horizon tilt from scrolling, radians (~15 degrees). */
export const MAX_TILT = 0.26;

/** The horizon leans with the (smoothed) scroll speed, px/s (+ = down), and comes back level when it stops. */
export function scrollTilt(h: Hud, pxPerSec: number): void {
  h.tiltGoal = clamp(pxPerSec * 0.00013, -MAX_TILT, MAX_TILT);
}

export function powerDown(h: Hud, now: number): void {
  if (h.power === "down" || h.power === "off") return;
  h.power = "down";
  h.powerAt = now;
}

export function powerUp(h: Hud, now: number): void {
  if (h.power === "on" || h.power === "boot") return;
  h.power = "boot";
  h.powerAt = now;
}

export function stepHud(h: Hud, dt: number, now: number, scene: HudScene, input: HudInput, rng: Rng, glideEvery: number): void {
  const R = scene.R;
  if (h.power === "boot" && now - h.powerAt >= BOOT_MS) h.power = "on";
  if (h.power === "down" && now - h.powerAt >= DOWN_MS) h.power = "off";
  h.pulses = h.pulses.filter((p) => now - p.at < PULSE_MS[p.kind]);
  if (h.blast && (now - h.blast.at >= BLAST.end || h.power !== "on")) h.blast = null;
  if (h.reactor < REACTOR.full) h.reactor = Math.min(REACTOR.full, h.reactor + REACTOR.recharge * dt);

  const want = h.power === "on" || h.power === "boot" ? intent(now, scene, input) : null;
  if (want) {
    h.driven = true;
    h.tx = want.x;
    h.ty = want.y;
    h.spring = want.spring;
    if (want.lock && !h.lockOn) {
      addPulse(h, "lock", now);
      h.lockedAt = now;
    }
    h.lockOn = want.lock;
    if (want.ctrl) h.ctrl = want.ctrl;
    h.nextGlideAt = now + dwellMs(rng, glideEvery);
  } else {
    if (h.driven) {
      // The visitor let go: back to the nearest spot of the empty left.
      h.driven = false;
      h.spot = nearestSpot(scene.spots, h.x, h.y);
      h.spring = "glide";
      h.nextGlideAt = now + dwellMs(rng, glideEvery) * 0.6;
    } else if (now >= h.nextGlideAt && h.power === "on") {
      h.spot = pickSpot(scene.spots, h.spot, h.x, h.y, 3 * R, rng);
      h.spring = "glide";
      h.nextGlideAt = now + dwellMs(rng, glideEvery);
    }
    const s = scene.spots[h.spot] ?? scene.home;
    h.tx = s.x;
    h.ty = s.y;
    h.lockOn = false;
  }
  const framing = Boolean(want?.ctrl);

  const [omega, zeta] = SPRINGS[h.spring];
  springStep(h, h.tx, h.ty, omega, zeta, dt);

  // Rings: snap in fast (120 ms), let go a little slower.
  h.lock = approach(h.lock, h.lockOn ? 1 : 0, h.lockOn ? 1000 / LOCK_IN_MS : 1000 / LOCK_OUT_MS, dt);
  h.ctrlT = approach(h.ctrlT, framing ? 1 : 0, 1000 / CTRL_MS, dt);
  if (h.ctrlT === 0 && !framing) h.ctrl = null;

  // Bracket box, relative to the centre: around the control, or a square that closes on lock.
  let tbx = 0;
  let tby = 0;
  const sq = R * (1.32 - 0.46 * easeOutCubic(h.lock));
  let tbw = sq;
  let tbh = sq;
  if (h.ctrl) {
    const c = h.ctrl;
    const k = easeOutCubic(h.ctrlT);
    const pad = Math.max(5, R * 0.14);
    tbx = (c.left + c.width / 2 - h.x) * k;
    tby = (c.top + c.height / 2 - h.y) * k;
    tbw = sq + (c.width / 2 + pad - sq) * k;
    tbh = sq + (c.height / 2 + pad - sq) * k;
  }
  const kb = 1 - Math.exp(-dt * 30);
  h.bx += (tbx - h.bx) * kb;
  h.by += (tby - h.by) * kb;
  h.bw += (tbw - h.bw) * kb;
  h.bh += (tbh - h.bh) * kb;

  // Horizon: a light, slightly underdamped spring to where scroll speed leans it (a wobble as it levels).
  h.tiltV += (100 * (h.tiltGoal - h.tilt) - 9 * h.tiltV) * dt;
  h.tilt = clamp(h.tilt + h.tiltV * dt, -0.4, 0.4);
}

/** Nothing moving but the rings' own scan (a cheaper frame rate is fine). */
export function isCalm(h: Hud, now: number): boolean {
  return (
    h.power === "on" &&
    !h.driven &&
    h.pulses.length === 0 &&
    h.blast === null &&
    Math.hypot(h.vx, h.vy) < 1.5 &&
    Math.hypot(h.tx - h.x, h.ty - h.y) < 0.6 &&
    (h.lock === 0 || h.lock === 1) &&
    (h.ctrlT === 0 || h.ctrlT === 1) &&
    Math.abs(h.tilt) < 0.002 &&
    Math.abs(h.tiltGoal) < 0.002 &&
    Math.abs(h.tiltV) < 0.01 &&
    now < h.nextGlideAt
  );
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOut(t: number): number {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

/**
 * Should the HUD power down or boot, given how far the page is scrolled past the
 * hero's top (`scrolled`, px) and where the reticle is (layer y)? It powers down
 * as soon as its top edge would slide under `ceiling` (the navbar, or the top of
 * the screen on a phone) or half the hero has gone; it boots again once it is
 * clearly back in view.
 */
export function powerWanted(
  power: Power,
  scrolled: number,
  sectionHeight: number,
  y: number,
  R: number,
  ceiling: number
): "down" | "up" | null {
  const top = y - 1.45 * R - scrolled;
  if ((power === "on" || power === "boot") && (scrolled > sectionHeight * 0.5 || top < ceiling)) return "down";
  if (power === "off" && scrolled < sectionHeight * 0.35 && top > ceiling + 0.6 * R) return "up";
  return null;
}
