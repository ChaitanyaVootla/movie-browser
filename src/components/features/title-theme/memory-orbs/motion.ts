/**
 * The orbs' motion. Pure: state in, state out, no DOM (unit-tested).
 *
 * On the track an orb is a point at arc length `s` held to its seat by a
 * soft, lightly damped spring: pushed off it (a roll, a nudge, a collision,
 * a scroll) it rolls back and rocks two or three times before it rests. A
 * spontaneous roll DRIVES the spring's goal from the old seat to a free one
 * with a profile that starts gently and arrives at speed, so the orb eases
 * off, runs, overshoots into the dip and rocks there. Its turn is the
 * distance travelled over its radius (it rolls, never slides). Orbs touching
 * exchange momentum (the struck one rolls on a little). Off the track (a new
 * orb dropping in, the leaving one falling off an end) it is a free body under
 * gravity: a drop lands with one soft bounce, then joins the track.
 */

import type { Rng } from "../kit/rng";
import { EMOTION_ORDER, type Emotion } from "./colours";
import { arcAtX, pointAt, type Track } from "./track";

export type OrbMode = "track" | "fall" | "gone";

export interface Drive {
  from: number;
  to: number;
  t: number;
  dur: number;
}

export interface Orb {
  id: number;
  emotion: Emotion;
  /** The brighter one (a core memory). */
  core: boolean;
  mode: OrbMode;
  /** Arc length along the track and its rate (px, px/s). */
  s: number;
  v: number;
  /** Index into the world's seats; -1 = leaving the logo. */
  seat: number;
  drive: Drive | null;
  /** Position (layer px; the centre) and, off the track, velocity. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turn in radians (distance / radius). */
  angle: number;
  opacity: number;
  bounces: number;
  /** Falling off an end (fades out), as opposed to dropping in. */
  leaving: boolean;
  /** Turned blue by a resting pointer (stays blue). */
  blue: boolean;
  /** A new orb forms in the air for this long (s) before it falls (while the others make room). */
  hold: number;
}

export interface OrbWorld {
  track: Track;
  seats: number[];
  /** Orb radius and diameter (px). */
  r: number;
  d: number;
  orbs: Orb[];
  nextId: number;
}

/** Spring: ~1 Hz, lightly damped (about three visible rocks). */
export const SPRING_K = (2 * Math.PI * 1.0) ** 2;
export const SPRING_C = 2 * 0.16 * (2 * Math.PI * 1.0);
/** Rolling speed of a spontaneous roll (px/s) and its shortest duration (s). */
export const ROLL_SPEED = 62;
export const ROLL_MIN_S = 0.8;
/** Gravity for drops and falls (px/s^2). */
export const GRAVITY = 1700;
/** Restitution between two orbs, and of the one bounce on landing. */
export const ORB_E = 0.55;
export const LAND_E = 0.3;
/** Fade-out time of a leaving orb (s), fade-in of a new one. */
export const LEAVE_FADE_S = 0.3;
export const ARRIVE_FADE_S = 0.35;

/** The roll's goal profile: starts gently (zero speed), arrives at full speed. */
export function driveProfile(u: number): number {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (2 - t);
}

function placeOnTrack(o: Orb, track: Track): void {
  const p = pointAt(track, o.s);
  o.x = p.x;
  o.y = p.y;
}

function newOrb(id: number, emotion: Emotion, core: boolean): Orb {
  return { id, emotion, core, mode: "track", s: 0, v: 0, seat: -1, drive: null, x: 0, y: 0, vx: 0, vy: 0, angle: 0, opacity: 1, bounces: 0, leaving: false, blue: false, hold: 0 };
}

/** The seats in use (by orbs on or dropping onto the track). */
export function takenSeats(w: OrbWorld): Set<number> {
  const taken = new Set<number>();
  for (const o of w.orbs) if (o.mode !== "gone" && o.seat >= 0) taken.add(o.seat);
  return taken;
}

/**
 * A world of `n` orbs on `seats` (n + 1 of them: one stays free). Keeps the
 * previous world's orbs (colours, blue, order, free seat) when it had the same
 * number; otherwise starts fresh with a seeded colour order and free seat.
 */
export function layoutWorld(prev: OrbWorld | null, track: Track, seats: number[], d: number, n: number, rng: Rng): OrbWorld {
  const r = d / 2;
  const live = prev ? prev.orbs.filter((o) => o.mode !== "gone" && !o.leaving).sort((a, b) => a.s - b.s) : [];
  const keep = prev !== null && live.length === n && seats.length === prev.seats.length;
  const w: OrbWorld = { track, seats, r, d, orbs: [], nextId: prev?.nextId ?? 0 };
  if (keep) {
    // Same seat for each orb (its rank among the seats it held).
    const held = live.map((o) => (o.seat >= 0 ? o.seat : 0));
    live.forEach((o, i) => {
      o.seat = Math.min(seats.length - 1, held[i]);
      o.mode = "track";
      o.drive = null;
      o.v = 0;
      o.s = seats[o.seat];
      o.opacity = 1;
      placeOnTrack(o, track);
      w.orbs.push(o);
    });
    return w;
  }
  // The free seat: one of the inner seats.
  const free = seats.length > 2 ? 1 + Math.floor(rng() * (seats.length - 2)) : seats.length - 1;
  const coreAt = Math.floor(rng() * n);
  const colours = EMOTION_ORDER.slice(0, Math.max(1, Math.min(n, EMOTION_ORDER.length)));
  // Shuffle the colours (Fisher-Yates, seeded) so neighbours differ run to run.
  for (let i = colours.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [colours[i], colours[j]] = [colours[j], colours[i]];
  }
  let k = 0;
  for (let seat = 0; seat < seats.length && k < n; seat++) {
    if (seat === free) continue;
    const emotion = colours[k % colours.length];
    const o = newOrb(w.nextId++, emotion, k === coreAt);
    o.seat = seat;
    o.s = seats[seat];
    o.angle = rng() * Math.PI * 2;
    placeOnTrack(o, track);
    w.orbs.push(o);
    k++;
  }
  return w;
}

/** Nearest free seat to arc length s (excluding `skip`), or -1. */
export function nearestFreeSeat(w: OrbWorld, s: number, skip = -1): number {
  const taken = takenSeats(w);
  let best = -1;
  let bestD = Infinity;
  w.seats.forEach((seatS, i) => {
    if (taken.has(i) || i === skip) return;
    const dd = Math.abs(seatS - s);
    if (dd < bestD) {
      bestD = dd;
      best = i;
    }
  });
  return best;
}

/** Starts one spontaneous roll: an orb next to a free seat rolls into it. Returns its id, or -1. */
export function startRoll(w: OrbWorld, rng: Rng): number {
  const taken = takenSeats(w);
  const candidates: { o: Orb; to: number }[] = [];
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.drive || o.seat < 0) continue;
    for (const to of [o.seat - 1, o.seat + 1]) if (to >= 0 && to < w.seats.length && !taken.has(to)) candidates.push({ o, to });
  }
  if (candidates.length === 0) return -1;
  const { o, to } = candidates[Math.floor(rng() * candidates.length)];
  const dist = Math.abs(w.seats[to] - o.s);
  o.seat = to;
  o.drive = { from: o.s, to: w.seats[to], t: 0, dur: Math.max(ROLL_MIN_S, dist / ROLL_SPEED) };
  return o.id;
}

/** The track's tangent (unit) at arc length s. */
export function tangentAt(track: Track, s: number): { tx: number; ty: number } {
  const a = pointAt(track, s - 2);
  const b = pointAt(track, s + 2);
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { tx: (b.x - a.x) / len, ty: (b.y - a.y) / len };
}

/**
 * A moving pointer at (px, py) with velocity (vx, vy) px/s nudges the orbs it
 * passes over, along the track, gently. Returns true when one was nudged.
 */
export function nudge(w: OrbWorld, px: number, py: number, vx: number, vy: number): boolean {
  let any = false;
  const reach = w.r * 1.5;
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.seat < 0) continue;
    const dist = Math.hypot(px - o.x, py - o.y);
    if (dist > reach) continue;
    const { tx, ty } = tangentAt(w.track, o.s);
    const along = vx * tx + vy * ty;
    if (Math.abs(along) < 40) continue;
    const dv = Math.max(-70, Math.min(70, along * 0.1)) * (1 - dist / reach);
    o.v += dv;
    o.drive = null;
    any = true;
  }
  return any;
}

/** Scrolling: every orb on the track rolls with the page (down = toward the low, left end) and settles. */
export function scrollKick(w: OrbWorld, deltaY: number): void {
  const dv = Math.max(-110, Math.min(110, -deltaY * 2));
  if (Math.abs(dv) < 1) return;
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.seat < 0) continue;
    o.v += dv;
    o.drive = null;
  }
}

/**
 * A new orb drops in above layer x (clamped onto the track), from `fromY`.
 * The orb at the far end leaves (rolls off that end and fades) so the count
 * holds. Returns the new orb, or null when there is nothing to drop onto.
 */
export function dropOrb(w: OrbWorld, x: number, fromY: number, emotion: Emotion): Orb | null {
  const track = w.track;
  const sClick = arcAtX(track, x);
  const leaveRight = sClick < track.length / 2;
  const onTrack = w.orbs.filter((o) => o.mode === "track" && o.seat >= 0);
  if (onTrack.length > 0) {
    const out = onTrack.reduce((a, b) => (leaveRight ? (b.s > a.s ? b : a) : b.s < a.s ? b : a));
    out.seat = -1;
    out.leaving = true;
    const to = leaveRight ? track.length + w.r : -w.r;
    out.drive = { from: out.s, to, t: 0, dur: Math.max(0.5, Math.abs(to - out.s) / (ROLL_SPEED * 1.6)) };
  }
  // The seat under the click; when it is taken, the orbs between it and the
  // nearest free seat each roll one seat over (the nearest to the gap first) to make room.
  let seat = 0;
  w.seats.forEach((s, i) => {
    if (Math.abs(s - sClick) < Math.abs(w.seats[seat] - sClick)) seat = i;
  });
  const owner = (i: number) => w.orbs.find((o) => o.mode !== "gone" && o.seat === i) ?? null;
  if (owner(seat)) {
    const free = nearestFreeSeat(w, w.seats[seat]);
    if (free < 0) return null;
    const dir = Math.sign(free - seat);
    let delay = 0.2;
    for (let i = free - dir; i !== seat - dir; i -= dir) {
      const o = owner(i);
      if (!o) continue;
      o.seat = i + dir;
      const dist = Math.abs(w.seats[o.seat] - o.s);
      o.drive = { from: o.s, to: w.seats[o.seat], t: -delay, dur: Math.max(ROLL_MIN_S * 0.7, dist / (ROLL_SPEED * 1.3)) };
      delay += 0.14;
    }
  }
  const o = newOrb(w.nextId++, emotion, false);
  o.seat = seat;
  // Land near the click, then roll into the seat: up to half a seat out on a side with no orb, never onto a neighbour.
  const taken = takenSeats(w);
  const spacing = w.seats.length > 1 ? (w.seats[w.seats.length - 1] - w.seats[0]) / (w.seats.length - 1) : w.d;
  const room = (i: number) => (i < 0 || i >= w.seats.length || !taken.has(i) ? spacing * 0.5 : Math.max(0, spacing - w.d * 1.01));
  const sLand = Math.max(w.seats[seat] - room(seat - 1), Math.min(w.seats[seat] + room(seat + 1), sClick));
  const land = pointAt(track, sLand);
  o.mode = "fall";
  o.hold = delayOf(w, seat) + 0.25;
  o.x = land.x;
  o.y = Math.min(fromY, land.y - w.d * 1.2);
  o.opacity = 0;
  o.angle = 0;
  w.orbs.push(o);
  return o;
}

/** How long until the orbs rolling over to free a seat are clear of it (s). */
function delayOf(w: OrbWorld, seat: number): number {
  let wait = 0;
  for (const o of w.orbs) {
    if (o.mode !== "track" || !o.drive || o.leaving) continue;
    if (Math.abs(o.drive.from - w.seats[seat]) > w.d * 1.6) continue;
    wait = Math.max(wait, o.drive.dur * 0.55 - o.drive.t);
  }
  return wait;
}

/** Steps an orb on the track (semi-implicit Euler, sub-stepped). */
function stepTrack(w: OrbWorld, o: Orb, dt: number): void {
  const before = o.s;
  if (o.drive) {
    o.drive.t += dt;
    if (o.drive.t >= o.drive.dur) o.drive = null;
  }
  const goal = o.drive ? o.drive.from + (o.drive.to - o.drive.from) * driveProfile(o.drive.t / o.drive.dur) : o.seat >= 0 ? w.seats[o.seat] : o.s + o.v * dt;
  if (o.seat >= 0 || o.drive) {
    const a = SPRING_K * (goal - o.s) - SPRING_C * o.v;
    o.v += a * dt;
  }
  o.s += o.v * dt;
  o.angle += (o.s - before) / w.r;
  if (o.leaving && (o.s < 0 || o.s > w.track.length)) {
    // Off the end of the logo: fall, keeping the speed.
    const { tx, ty } = tangentAt(w.track, Math.min(w.track.length, Math.max(0, o.s)));
    const p = pointAt(w.track, o.s);
    o.mode = "fall";
    o.x = p.x;
    o.y = p.y;
    o.vx = tx * o.v;
    o.vy = Math.max(0, ty * o.v);
    return;
  }
  placeOnTrack(o, w.track);
}

function stepFall(w: OrbWorld, o: Orb, dt: number): void {
  if (!o.leaving && o.hold > 0) {
    // Forming in the air: it fades in, then falls.
    o.hold -= dt;
    o.opacity = Math.min(1, o.opacity + dt / ARRIVE_FADE_S);
    return;
  }
  o.vy += GRAVITY * dt;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  o.angle += (o.vx * dt) / w.r;
  if (o.leaving) {
    o.opacity = Math.max(0, o.opacity - dt / LEAVE_FADE_S);
    if (o.opacity <= 0) o.mode = "gone";
    return;
  }
  o.opacity = Math.min(1, o.opacity + dt / ARRIVE_FADE_S);
  const s = arcAtX(w.track, o.x);
  const ground = pointAt(w.track, s).y;
  if (o.vy > 0 && o.y >= ground) {
    o.y = ground;
    if (o.bounces === 0 && o.vy > 120) {
      o.vy = -o.vy * LAND_E;
      o.bounces = 1;
      return;
    }
    // Down: on the track, rolling on into its seat.
    o.mode = "track";
    o.s = s;
    o.v = o.vx;
    o.vx = 0;
    o.vy = 0;
    o.opacity = 1;
    placeOnTrack(o, w.track);
  }
}

/** Two neighbours on the track never overlap: pushed apart, momentum exchanged. */
function collide(w: OrbWorld): void {
  const on = w.orbs.filter((o) => o.mode === "track").sort((a, b) => a.s - b.s);
  for (let i = 0; i + 1 < on.length; i++) {
    const a = on[i];
    const b = on[i + 1];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const gap = w.d * 0.98 - dist;
    if (gap <= 0 && b.s > a.s) continue;
    const push = Math.max(0, gap) / 2 + (b.s <= a.s ? 0.5 : 0);
    a.s -= push;
    b.s += push;
    placeOnTrack(a, w.track);
    placeOnTrack(b, w.track);
    if (a.v > b.v) {
      const mean = (a.v + b.v) / 2;
      const half = ((a.v - b.v) / 2) * ORB_E;
      a.v = mean - half;
      b.v = mean + half;
      // The striker gives up its run: it settles back into its own seat.
      if (a.drive && !a.leaving) a.drive = null;
      if (b.drive && !b.leaving) b.drive = null;
    }
  }
}

/** A pushed orb that ends up nearer a free seat than its own takes that seat. */
function reseat(w: OrbWorld): void {
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.seat < 0 || o.drive) continue;
    const own = Math.abs(w.seats[o.seat] - o.s);
    if (own < w.d * 0.55) continue;
    const free = nearestFreeSeat(w, o.s, o.seat);
    if (free >= 0 && Math.abs(w.seats[free] - o.s) < own) o.seat = free;
  }
}

/** One step of every orb (dt in seconds; sub-stepped at <= 1/120 s). */
export function stepWorld(w: OrbWorld, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  for (let k = 0; k < n; k++) {
    for (const o of w.orbs) {
      if (o.mode === "track") stepTrack(w, o, h);
      else if (o.mode === "fall") stepFall(w, o, h);
    }
    collide(w);
  }
  reseat(w);
  if (w.orbs.some((o) => o.mode === "gone")) w.orbs = w.orbs.filter((o) => o.mode !== "gone");
}

/** Everything is resting in its seat (then snapped exactly into it). */
export function settle(w: OrbWorld): boolean {
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.drive || o.seat < 0) return false;
    if (Math.abs(o.v) > 1.5 || Math.abs(o.s - w.seats[o.seat]) > 0.4) return false;
  }
  for (const o of w.orbs) {
    o.v = 0;
    o.s = w.seats[o.seat];
    placeOnTrack(o, w.track);
  }
  return true;
}

/** The orb under (px, py), within its radius (on the track only), or null. */
export function orbAt(w: OrbWorld, px: number, py: number, slack = 1): Orb | null {
  let best: Orb | null = null;
  let bestD = Infinity;
  for (const o of w.orbs) {
    if (o.mode !== "track" || o.leaving) continue;
    const dd = Math.hypot(px - o.x, py - o.y);
    if (dd <= w.r * slack && dd < bestD) {
      best = o;
      bestD = dd;
    }
  }
  return best;
}
