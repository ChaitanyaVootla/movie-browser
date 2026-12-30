/**
 * Pure: the letters standing in the mud. Each is a stiff board: the mud holds its foot like glue, a dome
 * under it lifts and tips it, a hand pulls it out against the suction, and it falls back with a plop.
 */
import { clamp, stepSpring, type Spring } from "../kit";
import { SUNK } from "./layout";

/** A letter's box in units, from the left end and the foot line of the logo: `left`, `right`, height, and what hangs under the line. */
export interface LetterBox {
  left: number;
  right: number;
  height: number;
  bottom: number;
}
export interface Letter {
  box: LetterBox;
  /** Its middle, from the camera's axis. */
  x: number;
  /** Away from its place: sideways, up, and its slant (radians, clockwise). */
  side: Spring;
  lift: Spring;
  turn: Spring;
  held: boolean;
  /** The hand's pull while held. */
  pull: { x: number; y: number };
  /** Out of the mud. */
  free: boolean;
  /** How much deeper it wants to stand (units) and how slanted, both set by the play. */
  deeper: number;
  slant: number;
  /** Seconds since it last plopped in, for the mud on it. */
  wet: number;
}

/** It is never sunk more than this over its rest: a fifth of the lowest letter in all. */
export const MOST_DEEPER = 8;
/** The mud lets go here. */
export const LETS_GO = 20;
const GRAVITY = 1500;
/** Quicker than this and the mud cannot hold it. */
const HOP = 60;

export function newLetter(box: LetterBox, middle: number): Letter {
  return {
    box, x: (box.left + box.right) / 2 - middle,
    side: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, turn: { x: 0, v: 0 },
    held: false, pull: { x: 0, y: 0 }, free: false, deeper: 0, slant: 0, wet: 1,
  };
}

export interface Support {
  /** Height of the ground under its foot, and how it slopes to the right. */
  h: number;
  slope: number;
}
export type Heard = "loose" | "plop" | null;

/** Steps one letter; says when the mud lets go of it and when it falls back in, and how fast. */
export function stepLetter(l: Letter, on: Support, dt: number): { heard: Heard; speed: number } {
  l.wet += dt;
  const ground = on.h - l.deeper;
  const out = l.lift.x - ground;
  let heard: Heard = null;
  let speed = 0;
  if (l.held) {
    // It clings: until it lets go, only part of the pull arrives.
    if (!l.free && l.pull.y * 0.42 > LETS_GO) {
      l.free = true;
      heard = "loose";
      l.lift.v += 260;
      l.turn.v += (l.pull.x >= 0 ? 1 : -1) * 2.4;
    }
    const k = l.free ? 1 : 0.42;
    stepSpring(l.lift, Math.max(ground - 4, l.pull.y * k), dt, l.free ? 4.2 : 3, 0.62);
    stepSpring(l.side, l.pull.x * (l.free ? 1 : 0.2), dt, l.free ? 4.2 : 3, 0.7);
    stepSpring(l.turn, clamp(l.pull.x * (l.free ? 0.0016 : 0.002) + l.side.v * 0.0005, -0.32, 0.32), dt, 2.2, 0.35);
    return { heard, speed };
  }
  // Clear of the mud, or thrown hard enough to come clear of it.
  if ((out > SUNK + 1 && (l.free || l.lift.v > 0)) || l.lift.v > HOP) {
    l.free = true;
    let left = dt;
    while (left > 0) {
      const h = Math.min(left, 1 / 120);
      l.lift.v -= GRAVITY * h;
      l.lift.x += l.lift.v * h;
      left -= h;
    }
    stepSpring(l.side, 0, dt, 1.5, 0.9);
    stepSpring(l.turn, l.slant, dt, 0.8, 0.5);
    if (l.lift.x > ground + SUNK + 1 || l.lift.v > 0) return { heard, speed };
  }
  if (l.free) {
    l.free = false;
    heard = "plop";
    speed = Math.max(0, -l.lift.v);
    l.lift.v *= 0.22;
    l.wet = 0;
  }
  // In the mud: slow, no bouncing; quicker when a dome comes up under it.
  const rising = ground > l.lift.x;
  stepSpring(l.lift, ground, dt, rising ? 3.4 : 1.5, rising ? 0.9 : 0.85);
  if (l.lift.x < ground - 6) [l.lift.x, l.lift.v] = [ground - 6, Math.max(0, l.lift.v)];
  if (on.h < 2) l.lift.x = Math.max(l.lift.x, -MOST_DEEPER);
  stepSpring(l.side, 0, dt, 0.8, 1);
  stepSpring(l.turn, clamp(l.slant + on.slope, -0.5, 0.5), dt, 1.5, 0.5);
  return { heard, speed };
}

export const letterRests = (l: Letter): boolean =>
  !l.held && !l.free && Math.abs(l.lift.v) + Math.abs(l.side.v) < 0.4 && Math.abs(l.turn.v) < 0.004 && Math.abs(l.lift.x + l.deeper) < 0.3 && Math.abs(l.side.x) < 0.3 && Math.abs(l.turn.x - l.slant) < 0.004;

/** Where a point of the letter is now: `u` from its middle, `v` over its lower end; returns x and the height over the mud line. */
export function poseOf(l: Letter, u: number, v: number): { x: number; y: number } {
  const [c, s] = [Math.cos(l.turn.x), Math.sin(l.turn.x)];
  // It tips over the middle of its foot, where the mud holds it.
  const q = v - SUNK;
  return { x: l.x + l.side.x + u * c + q * s, y: l.lift.x + q * c - u * s };
}
