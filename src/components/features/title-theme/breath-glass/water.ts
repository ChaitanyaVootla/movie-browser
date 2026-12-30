/**
 * The water on the glass that is big enough to have a life (pure): beads that sit, drops that swell, hang,
 * let go and run. Everything smaller is drawn by the shader.
 */
import { between, type Rng } from "../kit";
import { valueNoise } from "./noise";

export type Mode = "still" | "swell" | "run" | "hang";

export interface Drop {
  x: number;
  y: number;
  /** Radius, css px. */
  r: number;
  vx: number;
  vy: number;
  mode: Mode;
  /** Seconds left of a pause (hanging, stuck for a moment). */
  hold: number;
  /** The radius it swells to before it lets go. */
  goal: number;
  /** 0 round .. 1 long: how much it is drawn out by its weight or its speed. */
  stretch: number;
  seed: number;
  /** Which way it goes round a letter: -1, 1, 0 = none met. */
  way: number;
  /** Way since it left the last bead behind. */
  since: number;
  /** Seconds it has been there. */
  age: number;
}

export interface World {
  width: number;
  /** Drops leave the pane below this. */
  bottom: number;
  /** Paint of a letter here. */
  ink: (x: number, y: number) => boolean;
  /** 0..1: how quiet it must be here. */
  quiet: (x: number, y: number) => number;
  /** 0..1: mist to take along. */
  mist: (x: number, y: number) => number;
}

export interface Track {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
}

export interface Water {
  readonly drops: Drop[];
  /** A bead that just sits there. */
  bead: (x: number, y: number, r: number) => void;
  /** Water gathers here until it is heavy enough to go. */
  gather: (x: number, y: number, goal: number, from?: number) => void;
  /** One step. `tracks` gets what the running drops wiped. Returns whether anything moved. */
  step: (dt: number, world: World, tracks: Track[]) => boolean;
  /** Slow drying, for the quiet times. */
  dry: (dt: number, world: World) => void;
  /** Whether something swells, hangs or runs. */
  readonly alive: boolean;
  /** Changes whenever a drop came, went or moved. */
  readonly version: number;
}

const MAX = 460;
/** Below this a drop clings to the glass. */
export const CLING = 2.9;

/** How fast a drop of this size wants to run, px/s. */
export const runSpeed = (r: number): number => (r <= CLING ? 0 : 30 * (r - CLING) ** 1.25 + 14);

export function createWater(rng: Rng): Water {
  const drops: Drop[] = [];
  let version = 1;
  let alive = false;
  const add = (x: number, y: number, r: number, mode: Mode, goal: number): Drop => {
    if (drops.length >= MAX) {
      // The oldest bead nobody would miss.
      let at = -1;
      for (let i = 0; i < drops.length; i++) if (drops[i].mode === "still" && (at < 0 || drops[i].r < drops[at].r)) at = i;
      if (at >= 0) drops.splice(at, 1);
    }
    const d: Drop = { x, y, r, vx: 0, vy: 0, mode, hold: 0, goal, stretch: 0, seed: rng() * 997, way: 0, since: 0, age: 0 };
    drops.push(d);
    version++;
    return d;
  };

  /** Takes in every smaller drop it touches. */
  const swallow = (d: Drop) => {
    for (let i = drops.length - 1; i >= 0; i--) {
      const o = drops[i];
      if (o === d || o.r <= 0) continue;
      const reach = d.r * 0.92 + o.r * 0.8;
      const [dx, dy] = [o.x - d.x, o.y - d.y - d.r * 0.2];
      if (dx * dx + dy * dy > reach * reach) continue;
      if (o.mode === "run" && o.r > d.r) continue;
      // Not the bead it has just left behind.
      if (o.mode === "still" && o.age < 0.25 && o.y < d.y) continue;
      d.r = Math.min(9.5, Math.cbrt(d.r ** 3 + o.r ** 3));
      d.x += dx * 0.18 * Math.min(1, (o.r / d.r) ** 2);
      o.r = 0;
    }
  };

  const run = (d: Drop, dt: number, world: World, tracks: Track[]) => {
    const [x0, y0] = [d.x, d.y];
    let want = runSpeed(d.r);
    if (d.hold > 0) {
      d.hold -= dt;
      want *= 0.04;
    } else if (rng() < dt * 0.75) d.hold = between(rng, 0.12, 0.62);
    // The quiet part of the glass is dry: it holds on to what comes.
    const calm = world.quiet(d.x, d.y + 16);
    want *= 1 - calm;
    let slant = (valueNoise(d.seed, d.y / 26) - 0.5) * 1.5 + (valueNoise(d.seed + 40, d.y / 7) - 0.5) * 0.7;
    // Paint in the way: along its edge to where it can go on, or hang there.
    const foot = d.y + d.r * 0.9;
    if (world.ink(d.x, foot) || world.ink(d.x, d.y)) {
      if (!d.way) {
        d.way = 1;
        for (let k = 1; k < 60; k++) {
          if (!world.ink(d.x - k, foot)) {
            d.way = -1;
            break;
          }
          if (!world.ink(d.x + k, foot)) break;
        }
      }
      want = Math.min(want, 34) * 0.5 + 8;
      d.x += d.way * 46 * dt;
      slant = 0;
    } else if (d.way) {
      d.way = 0;
      // Free again, right under a letter: it hangs there for a moment.
      if (world.ink(d.x, d.y - d.r - 3)) {
        d.mode = "hang";
        d.hold = between(rng, 0.5, 1.3);
      }
    }
    // Drops ahead draw it over a little.
    let pull = 0;
    for (const o of drops) {
      const [dx, dy] = [o.x - d.x, o.y - d.y];
      if (o !== d && o.r > 1.2 && dy > 0 && dy < 26 && Math.abs(dx) < 15) pull += Math.sign(dx) * (1 - Math.abs(dx) / 15) * o.r * 0.12;
    }
    d.vy += (want - d.vy) * (1 - Math.exp(-dt * (want > d.vy ? 4.5 : 13)));
    d.vx += (d.vy * Math.max(-1, Math.min(1, slant + pull)) - d.vx) * (1 - Math.exp(-dt * 16));
    d.x = Math.max(d.r, Math.min(world.width - d.r, d.x + d.vx * dt));
    d.y += d.vy * dt;
    const way = Math.hypot(d.x - x0, d.y - y0);
    d.stretch += (Math.min(1, d.vy / 210) - d.stretch) * (1 - Math.exp(-dt * 9));
    // It lives on the mist it runs through and leaves a film behind.
    d.r = Math.max(0.6, Math.min(9.5, d.r + way * (world.mist(d.x, d.y) * 0.011 - 0.0072)));
    d.since += way;
    const gap = 6 + 15 * valueNoise(d.seed + 9, d.y / 17);
    if (d.since > gap && way > 0) {
      d.since = 0;
      const r = Math.min(2.6, d.r * between(rng, 0.13, 0.36));
      d.r = Math.cbrt(Math.max(0.2, d.r ** 3 - r ** 3));
      add(x0 + between(rng, -0.35, 0.35) * d.r, y0 - d.r * 0.7, r, "still", 0);
    }
    if (way > 0.02) tracks.push({ x0, y0, x1: d.x, y1: d.y, r: Math.max(1.4, d.r * 0.8) });
    swallow(d);
    if (d.r <= CLING || (calm > 0.35 && d.vy < 9) || (d.r < 3.7 && d.vy < 7 && d.hold <= 0 && d.age > 6)) {
      d.mode = "still";
      d.vx = d.vy = 0;
    }
    if (d.y > world.bottom) d.r = 0;
  };

  return {
    drops,
    bead: (x, y, r) => void add(x, y, r, "still", 0),
    gather: (x, y, goal, from = 1.1) => {
      // Water that already waits there takes it.
      for (const o of drops) {
        if (o.mode === "swell" && Math.hypot(o.x - x, o.y - y) < 13) {
          o.goal = Math.min(8.4, o.goal + 0.5);
          return;
        }
      }
      add(x, y, from, "swell", goal);
      alive = true;
    },
    step(dt, world, tracks) {
      let moving = false;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.age += dt;
        if (d.mode === "still" || d.r <= 0) {
          if (d.stretch > 0.02) {
            d.stretch *= Math.exp(-dt * 5);
            moving = true;
          }
          continue;
        }
        moving = true;
        if (d.mode === "swell") {
          const left = d.goal - d.r;
          d.r += (left * 1.15 + 0.35) * dt;
          const heavy = Math.min(1, d.r / d.goal);
          d.stretch += (0.34 * heavy ** 4 - d.stretch) * (1 - Math.exp(-dt * 5));
          d.y += 5 * heavy ** 3 * dt;
          swallow(d);
          if (d.r >= d.goal) {
            d.mode = "hang";
            d.hold = between(rng, 0.25, 0.8);
          }
        } else if (d.mode === "hang") {
          d.hold -= dt;
          d.vy *= Math.exp(-dt * 12);
          d.vx = 0;
          d.y += 3.5 * dt;
          d.stretch += (0.42 - d.stretch) * (1 - Math.exp(-dt * 4));
          if (d.hold <= 0) {
            d.hold = 0;
            d.mode = d.r > CLING ? "run" : "still";
          }
        } else run(d, dt, world, tracks);
      }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].r <= 0) drops.splice(i, 1);
      if (moving) version++;
      alive = drops.some((d) => d.mode !== "still");
      return moving;
    },
    dry(dt, world) {
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (d.mode !== "still") continue;
        // Where mist lives, drops live; elsewhere they go in half a minute or so.
        d.r -= dt * 0.055 * (1 - Math.min(1, world.mist(d.x, d.y) * 1.8));
        if (d.r < 0.55) drops.splice(i, 1);
      }
      version++;
    },
    get alive() {
      return alive;
    },
    get version() {
      return version;
    },
  };
}
