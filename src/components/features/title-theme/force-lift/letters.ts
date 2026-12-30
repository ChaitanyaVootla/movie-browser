/** A letter as a heavy thing: it sticks to the wet ground, breaks free, hangs trembling, falls and rocks to rest. Pure; px and seconds. */
import { clamp, smoothstep } from "../kit";

export type Mode = "rest" | "stuck" | "up" | "fall" | "settle" | "held" | "skim" | "sunk" | "home";

export interface Letter {
  /** Home: the middle of the letter, half its size, and what makes it differ from its neighbours. */
  hx: number;
  hy: number;
  hw: number;
  hh: number;
  seed: number;
  mode: Mode;
  since: number;
  /** Offset from home. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  yaw: number;
  pitch: number;
  roll: number;
  vyaw: number;
  vpitch: number;
  vroll: number;
  /** Where the fall or the way home began. */
  from: { x: number; y: number; yaw: number; pitch: number; roll: number; vx: number; vy: number };
  skips: number;
  wet: number;
}

/** What pulls at it now. `lift` 0 lets go. */
export interface Pull {
  lift: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Added turn about its own upright axis (radians), already eased. */
  turn: number;
}
export interface Hand {
  x: number;
  y: number;
  /** 0 fresh, 1 worn out: the pull tires and the letter sags. */
  tired: number;
}
export type Cue = { kind: "free" | "land" | "skip" | "sink"; speed: number };

export interface LetterWorld {
  /** Letter height in px over 84: the size of every movement. */
  unit: number;
  /** The water under a letter whose middle is at `x` (layer px). */
  ground: (x: number) => number;
  minX: number;
  maxX: number;
  minY: number;
}

export const NO_PULL: Pull = { lift: 0, yaw: 0, pitch: 0, roll: 0, turn: 0 };
const STUCK_S = 0.2;
const GRAVITY = 2300;
/** From letting go until it stands in the title again: under 2 s in all. */
export const SKIM_S = 0.86;
const SUNK_S = 0.2;
const HOME_S = 0.68;

export const newLetter = (hx: number, hy: number, hw: number, hh: number, seed: number): Letter => ({
  hx, hy, hw, hh, seed, mode: "rest", since: 0, x: 0, y: 0, vx: 0, vy: 0, yaw: 0, pitch: 0, roll: 0, vyaw: 0, vpitch: 0, vroll: 0,
  from: { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, vx: 0, vy: 0 }, skips: 0, wet: 0,
});

export function enter(l: Letter, mode: Mode): void {
  l.mode = mode;
  l.since = 0;
  l.from = { x: l.x, y: l.y, yaw: l.yaw, pitch: l.pitch, roll: l.roll, vx: l.vx, vy: l.vy };
}

const spring = (at: number, v: number, to: number, w: number, z: number, dt: number): [number, number] => {
  const nv = v + ((to - at) * w * w - 2 * z * w * v) * dt;
  return [at + nv * dt, nv];
};

function turnTo(l: Letter, yaw: number, pitch: number, roll: number, w: number, z: number, dt: number): void {
  [l.yaw, l.vyaw] = spring(l.yaw, l.vyaw, yaw, w, z, dt);
  [l.pitch, l.vpitch] = spring(l.pitch, l.vpitch, pitch, w, z, dt);
  [l.roll, l.vroll] = spring(l.roll, l.vroll, roll, w, z, dt);
}

/** Upright again exactly when it touches the water. */
function straighten(l: Letter, left: number): void {
  l.yaw = l.from.yaw * left;
  l.pitch = l.from.pitch * left;
  l.roll = l.from.roll * left;
}

const TAU = Math.PI * 2;
/** A letter that turned all the way round is back where it was. */
const unwind = (a: number) => a - TAU * Math.round(a / TAU);

export function letGo(l: Letter, world: LetterWorld): void {
  l.yaw = unwind(l.yaw);
  const near = Math.abs(l.x) < l.hw * 0.7;
  if (l.mode === "held" && Math.hypot(l.vx, l.vy) > 420 * Math.max(0.7, world.unit)) {
    l.vx = clamp(l.vx * 1.05, -1500, 1500);
    l.vy = clamp(l.vy * 0.8, -620, 700);
    l.skips = 0;
    enter(l, "skim");
  } else enter(l, near ? "fall" : "sunk");
}

/** One step. Calls `cue` when it breaks free, touches the water or lands. */
export function stepLetter(l: Letter, dt: number, pull: Pull, hand: Hand | null, world: LetterWorld, cue: (c: Cue) => void): void {
  const u = world.unit;
  l.since += dt;
  l.wet = Math.max(0, l.wet - dt * 0.55);
  const floor = world.ground(l.hx + l.x) - l.hh - l.hy;
  switch (l.mode) {
    case "rest":
      if (pull.lift > 0) enter(l, "stuck");
      return;
    case "stuck":
      if (pull.lift <= 0) enter(l, "rest");
      else if (l.since > STUCK_S * (0.8 + 0.5 * l.seed)) {
        l.vy = -Math.min(150, 40 + pull.lift * 1.5) * u;
        l.wet = 1;
        enter(l, "up");
        cue({ kind: "free", speed: -l.vy });
      }
      return;
    case "up": {
      if (pull.lift <= 0) {
        letGo(l, world);
        return;
      }
      const w = 4.6 + 1.3 * l.seed;
      [l.y, l.vy] = spring(l.y, l.vy, -pull.lift, w, 0.52, dt);
      [l.x, l.vx] = spring(l.x, l.vx, 0, 5, 0.8, dt);
      const k = smoothstep(0, 18 * u, -l.y);
      turnTo(l, (pull.yaw + pull.turn) * k, pull.pitch * k, pull.roll * k, 3.8, pull.turn ? 0.95 : 0.6, dt);
      if (l.y > 0) l.y = 0;
      return;
    }
    case "held": {
      if (!hand) return;
      const heavy = 1 - 0.55 * hand.tired;
      const [wx, wy] = [l.vx, l.vy];
      [l.x, l.vx] = spring(l.x, l.vx, clamp(hand.x, world.minX + l.hw, world.maxX - l.hw) - l.hx, 11 * heavy, 0.72, dt);
      [l.y, l.vy] = spring(l.y, l.vy, Math.max(hand.y, world.minY + l.hh) - l.hy + hand.tired * 46 * u, 11 * heavy, 0.72, dt);
      if (l.y > floor) {
        // Pressed into the water: it drags there.
        if (l.vy > 120) cue({ kind: "skip", speed: l.vy });
        l.y = floor;
        l.vy = Math.min(0, l.vy);
      }
      // It hangs from the pull like a pendulum: what it is dragged through tips and turns it.
      const [ax, ay] = [(l.vx - wx) / Math.max(dt, 0.004), (l.vy - wy) / Math.max(dt, 0.004)];
      turnTo(l, clamp(l.vx / 1050, -0.75, 0.75) + 0.22 * Math.sin(l.since * 0.9 + 6 * l.seed), clamp(-l.vy / 1500 + ay / 60000, -0.45, 0.45), clamp(l.vx / 2100 + ax / 45000, -0.4, 0.4), 6.5, 0.42, dt);
      return;
    }
    case "skim":
      l.vy += GRAVITY * 0.62 * u * dt;
      l.vx *= Math.exp(-dt * 0.9);
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      if (l.hx + l.x < world.minX + l.hw || l.hx + l.x > world.maxX - l.hw) {
        l.x = clamp(l.x, world.minX + l.hw - l.hx, world.maxX - l.hw - l.hx);
        l.vx *= -0.4;
      }
      // Never edge-on: a letter in flight must still read as that letter.
      turnTo(l, clamp(l.vx / 1500, -0.62, 0.62), 0.3, clamp(l.vx / 2200, -0.5, 0.5), 5, 0.7, dt);
      if (l.y > floor && l.vy > 0) {
        cue({ kind: "skip", speed: l.vy });
        l.y = floor;
        l.vy = -Math.min(330 * u, l.vy * 0.62);
        l.vx *= 0.8;
        l.skips++;
      }
      if (l.since > SKIM_S) enter(l, "home");
      return;
    case "sunk": {
      // Dropped out over the flat: down, a ring, a breath, and it is drawn home.
      l.vy += GRAVITY * u * dt;
      l.vx *= Math.exp(-dt * 6);
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      turnTo(l, 0, 0, 0.03, 12, 0.7, dt);
      if (l.y > floor) {
        if (l.vy > 90) {
          cue({ kind: "sink", speed: l.vy });
          l.since = 0;
        }
        l.y = floor;
        l.vy = 0;
        if (l.since > SUNK_S) enter(l, "home");
      }
      return;
    }
    case "home": {
      const t = clamp(l.since / HOME_S, 0, 1);
      const e = t * t * (3 - 2 * t);
      const top = Math.min(l.from.y, -16 * u) * 0.5 - 20 * u;
      l.x = l.from.x * (1 - e);
      l.y = (1 - t) ** 2 * l.from.y + 2 * t * (1 - t) * top + t * t * -15 * u;
      l.vx = 0;
      l.vy = 0;
      straighten(l, 1 - smoothstep(0.1, 1, t));
      l.yaw += Math.sin(t * Math.PI) * clamp(l.from.x / 900, -0.7, 0.7);
      if (t >= 1) enter(l, "fall");
      return;
    }
    case "fall": {
      l.vy = Math.max(l.vy, -120 * u) + GRAVITY * u * dt;
      l.y += l.vy * dt;
      const left = l.from.y < -0.5 ? clamp(l.y / l.from.y, 0, 1) : 0;
      l.x = l.from.x * left;
      straighten(l, left);
      if (l.y < 0) return;
      cue({ kind: "land", speed: l.vy });
      l.x = 0;
      l.y = 0;
      l.yaw = 0;
      l.pitch = 0;
      l.roll = 0;
      l.vroll = (l.seed - 0.5) * Math.min(1, l.vy / 500) * 1.1;
      l.vy *= 0.22;
      l.wet = 1;
      enter(l, "settle");
      return;
    }
    case "settle":
      if (pull.lift > 0 && l.since > 0.25) {
        enter(l, "up");
        return;
      }
      // Down into the water a little and up again; it never lifts off by itself.
      [l.y, l.vy] = spring(l.y, l.vy, 0, 25, 0.36, dt);
      [l.roll, l.vroll] = spring(l.roll, l.vroll, 0, 21, 0.24, dt);
      if (l.since > 0.75) {
        l.y = 0;
        l.vy = 0;
        l.roll = 0;
        l.vroll = 0;
        enter(l, "rest");
      }
      return;
  }
}

export interface Pose {
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  roll: number;
}

/** Where to draw it: the body plus its trembling, stronger while it is stuck and when the pull tires. */
export function poseOf(l: Letter, clock: number, unit: number, tired = 0): Pose {
  const s = l.seed * 40;
  const shake = (a: number, b: number) => Math.sin(clock * a + s) * Math.sin(clock * b + 2 * s);
  if (l.mode === "stuck") {
    const k = Math.min(1, l.since / 0.12) * unit;
    return { x: l.x + shake(71, 43) * 1.3 * k, y: l.y, yaw: 0, pitch: 0, roll: shake(59, 37) * 0.012 };
  }
  const free = l.mode === "up" || l.mode === "held" ? smoothstep(0, 14 * unit, -l.y + (l.mode === "held" ? 20 : 0)) : 0;
  const k = free * (0.75 + 1.5 * tired);
  return {
    x: l.x + (shake(47, 31) * 0.9 + 2.2 * Math.sin(clock * 1.3 + s)) * k * unit,
    y: l.y + (shake(53, 29) * 1.1 + 2.6 * Math.sin(clock * 1.7 + 1.3 * s)) * k * unit,
    yaw: l.yaw + 0.05 * Math.sin(clock * 0.9 + s) * k,
    pitch: l.pitch + shake(41, 23) * 0.02 * k,
    roll: l.roll + (shake(61, 33) * 0.009 + 0.018 * Math.sin(clock * 1.1 + 0.7 * s)) * k,
  };
}

export const atRest = (l: Letter): boolean => l.mode === "rest";
