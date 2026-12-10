/**
 * The soot sprites' shared shapes and small helpers: the types of the crowd
 * and its things, the seeded random source, modes, starting a walk, soot puffs,
 * looking, and the spring every eased value rides on. Pure (no DOM).
 *
 * Units: CSS px in the ledge's frame (the logo's drawn rectangle), seconds.
 */

import { makeGait, type Gait, type GaitKind } from "./gait";
import { segmentOf, standRange, type Ledge } from "./ledge";

export type Mode =
  | "idle"
  | "walk"
  | "tired"
  | "startle"
  | "flee"
  | "hiding"
  | "emerge"
  | "eyeing"
  | "rush"
  | "pick"
  | "haul"
  | "eat"
  | "fetch"
  | "lift";

export type Load = "coal" | "candy" | null;

export interface Candy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where it comes to rest. */
  landX: number;
  restY: number;
  landed: boolean;
  bounced: boolean;
  angle: number;
  spin: number;
  color: number;
  claimedBy: number;
  taken: boolean;
  gone: boolean;
}

export interface LooseCoal {
  x: number;
  y: number;
  vy: number;
  restY: number;
  angle: number;
  shape: number;
  landed: boolean;
  owner: number;
}

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
}

export interface Sprite {
  id: number;
  size: number;
  /** Which baked body (fuzz pattern) and where in its boil it starts. */
  look: number;
  boil: number;
  carrier: boolean;
  x: number;
  facing: 1 | -1;
  gait: Gait | null;
  stopSoon: boolean;
  after: Mode | null;
  /** Leg lift of the body, px (spring). */
  raise: number;
  raiseV: number;
  /** Squash: 1 = round, < 1 = flattened (spring, slightly underdamped). */
  sy: number;
  syV: number;
  syTarget: number;
  /** How far it has sunk behind the letter under it, px (spring). */
  sink: number;
  sinkV: number;
  sinkTarget: number;
  load: Load;
  loadShape: number;
  /** 0 = the load rests on its head, 1 = held up at arm's length (spring). */
  lift: number;
  liftV: number;
  liftTarget: number;
  /** The candy shrinking as it is eaten (1..0). */
  loadScale: number;
  /** Load wobble, radians (spring). */
  tilt: number;
  tiltV: number;
  /** Struggle shake amplitude, px. */
  shake: number;
  eyeX: number;
  eyeY: number;
  eyeTX: number;
  eyeTY: number;
  nextLook: number;
  /** Eyes: 1 open .. 0 shut (blinks), wide (fright), squint (strain or delight). */
  open: number;
  blinkAt: number;
  wide: number;
  wideTarget: number;
  squint: number;
  squintTarget: number;
  mode: Mode;
  modeT: number;
  wait: number;
  coal: LooseCoal | null;
  candy: Candy | null;
  spot: { x: number; depth: number } | null;
  duckIn: number;
  ducking: boolean;
  safeFor: number;
  calm: number;
  puffed: boolean;
}

export interface World {
  ledge: Ledge;
  sprites: Sprite[];
  candies: Candy[];
  coals: LooseCoal[];
  puffs: Puff[];
  random: () => number;
  t: number;
  /** The pointer (or a resting finger) in the ledge's frame, or null. */
  threat: { x: number; y: number } | null;
  /** Hide when the threat is closer than this, px (0 = never). */
  shyR: number;
  /** Scrolled away from the top: all hide. Scrolling right now: all look up. */
  scrollHide: boolean;
  scrollLook: boolean;
  /** No soot puffs (frame governor level 2). */
  cheap: boolean;
}

export const GRAVITY = 1700;
export const MAX_PUFFS = 48;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function movingCount(world: World): number {
  let n = 0;
  for (const s of world.sprites) if (s.gait) n++;
  return n;
}

export function setMode(s: Sprite, mode: Mode, wait = 0) {
  s.mode = mode;
  s.modeT = 0;
  s.wait = wait;
  s.puffed = false;
}

export function startGait(world: World, s: Sprite, kind: GaitKind, to: number, after: Mode | null, speed = 1) {
  const seg = segmentOf(world.ledge, s.x);
  const [lo, hi] = standRange(seg, s.size);
  const target = Math.max(lo, Math.min(hi, to));
  if (Math.abs(target - s.x) < 1) {
    s.gait = null;
    s.after = null;
    if (after) setMode(s, after);
    return;
  }
  s.gait = makeGait(kind, s.x, target, s.size, speed);
  s.facing = s.gait.dir;
  s.stopSoon = false;
  s.after = after;
}

export function puff(world: World, x: number, y: number, n: number, spread: number) {
  if (world.cheap) return;
  for (let k = 0; k < n && world.puffs.length < MAX_PUFFS; k++) {
    const a = Math.PI * (0.15 + 0.7 * world.random()) + Math.PI;
    const v = spread * (0.4 + world.random());
    world.puffs.push({ x, y, vx: Math.cos(a) * v * 1.4, vy: Math.sin(a) * v * 0.6 - 6, life: 0, max: 0.6 + world.random() * 0.6, r: 0.8 + world.random() * 1.3 });
  }
}

export function lookAt(s: Sprite, x: number, y: number, eyeY: number) {
  const dx = x - s.x;
  const dy = y - eyeY;
  const d = Math.max(1, Math.hypot(dx, dy));
  s.eyeTX = dx / d;
  s.eyeTY = Math.max(-1, Math.min(0.8, dy / d));
}

export function stepSpring(x: number, v: number, target: number, omega: number, zeta: number, dt: number): [number, number] {
  const a = omega * omega * (target - x) - 2 * zeta * omega * v;
  const nv = v + a * dt;
  return [x + nv * dt, nv];
}
