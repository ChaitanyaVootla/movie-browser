/**
 * The bunch's physics. Pure (no DOM): a world of balloons tied by strings to
 * one knot, stepped in fixed substeps.
 *
 * Each balloon is a sphere in 3D (x right, y down, z toward the viewer) with
 * buoyancy (straight up), air drag, a slow breeze that sways the whole bunch
 * as one mass, a little jostle of its own, and a weak pull toward the bunch's
 * middle (strings tied together keep a bunch round). Its string is an
 * inextensible tether to the knot (slightly elastic only while the page is
 * scrolled). Balloons push each other apart; the hand (pointer or finger)
 * pushes them aside; a grabbed balloon follows the pointer on its string and
 * pulls the bunch that way. The buoyancy against the tether makes each
 * balloon an inverted pendulum (period ~3 s, lightly damped), which is what
 * gives the slow sway, the bob back with a small overshoot, and the 2-3 swings
 * after a release.
 *
 * Events: a balloon slips its knot every escapeMin..escapeMax seconds and rises
 * at a steady speed, its string trailing; a pop shrinks one to nothing, throws
 * three or four scraps and leaves its string hanging limp from the knot, draped
 * over the letters; below 10 tied balloons a new one rises into place.
 */

import type { BalloonScene } from "./layout";
import { profileTop } from "./layout";
import { makeChain, stepChain, type Chain, type Limp, type Scrap } from "./debris";

export type { Chain, Limp, Scrap };

export interface Rng {
  next(): number;
}

/** mulberry32: small, seeded, deterministic. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

const range = (rng: Rng, a: number, b: number) => a + (b - a) * rng.next();

/** The film's party mix, in the hues of the big bunch in the picture: red, amber, yellow, teal, blue, magenta, purple (+ sky and lime). */
export const BALLOON_COLORS = [
  "#e6402a", // red
  "#f08a26", // amber
  "#f6c526", // yellow
  "#24a596", // teal
  "#4470d0", // blue
  "#dd3f8c", // magenta
  "#7a4bb0", // purple
  "#5cbbe8", // sky
  "#8fca2c", // lime
] as const;

export type BalloonState = "tied" | "grow" | "free" | "pop";

export interface Balloon {
  id: number;
  color: number;
  /** Horizontal radius; the body is 1.16x taller. */
  r: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Knot to the balloon's centre, at rest. */
  len: number;
  /** Drawn tilt (rad, + clockwise) and its rate: lags the string's direction. */
  angle: number;
  /** Angular velocity of the tilt (rad/s). */
  av: number;
  /** A free balloon's turning bias (rad). */
  spin: number;
  state: BalloonState;
  /** Seconds in the current state. */
  t: number;
  /** Lagging midpoint of the string (the curve trails the balloon). */
  mx: number;
  my: number;
  mvx: number;
  mvy: number;
  /** Static bow of the string, a share of its length (signed): never a straight line. */
  bow: number;
  /** Own jostle phases. */
  ph1: number;
  ph2: number;
  /** Trailing string when free. */
  chain: Chain | null;
}

export interface Hand {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface BalloonWorld {
  balloons: Balloon[];
  scraps: Scrap[];
  limp: Limp[];
  time: number;
  nextEscape: number;
  lastPop: number;
  nextId: number;
  /** Breeze phases and periods (s). */
  wind: { p1: number; p2: number; p3: number; t1: number; t2: number; t3: number };
  /** Scroll strain, smoothed: + = scrolling down (the bunch strains up), - = up (it sags). */
  strain: number;
  grab: { id: number; x: number; y: number } | null;
  pops: number;
  escapes: number;
}

export interface WorldTraits {
  sway: number;
  escapeMin: number;
  escapeMax: number;
  /** A balloon slips its knot every escapeMin..escapeMax s (off on a phone, where it would cross the faces). */
  autoEscape: boolean;
}

/**
 * Desktop: an escaping balloon (and its string) fades out as its centre rises
 * from y 96 to y 64, so it never crosses the navbar's items at full strength
 * (they sit at y ~22..42). Measured on the centre: the bunch's top balloons rest
 * with their tops just under the navbar, so a top-edge band would start an escape
 * already faded.
 */
export const NAV_FADE = { from: 96, to: 64 } as const;

/** 0..1: how much of a free balloon is still drawn (1 below the fade band, 0 above it; always 1 on a phone). */
export function escapeAlpha(b: Balloon, scene: BalloonScene): number {
  if (b.state !== "free" || scene.phone) return 1;
  return Math.max(0, Math.min(1, (b.y - NAV_FADE.to) / (NAV_FADE.from - NAV_FADE.to)));
}

/** Tied balloons below this make a new one rise into place. */
export const MIN_TIED = 10;
/** Centre to the bottom of the tied nub, in radii. */
const NUB = 1.38;

/** The point under the balloon where its string is tied (bottom of the knot nub). */
export function nubPoint(b: Balloon, scale = 1): { x: number; y: number } {
  const d = b.r * NUB * scale;
  return { x: b.x - Math.sin(b.angle) * d, y: b.y + Math.cos(b.angle) * d };
}

/**
 * Rest places: a dome over the knot, as a real bunch makes. Strings are a few
 * lengths (the longest reach the top of the bunch, most are a little shorter),
 * spread round the lean direction across the bunch's width and in depth.
 */
function slots(scene: BalloonScene, n: number, rng: Rng): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [];
  const { cx, cy, rx, ry } = scene.bunch;
  const K = scene.knot;
  const topY = cy - ry + scene.r * 1.16;
  const ux0 = cx - K.x;
  const uy0 = topY - K.y;
  const Ltop = Math.hypot(ux0, uy0) || 1;
  const ux = ux0 / Ltop;
  const uy = uy0 / Ltop;
  const spread = Math.asin(Math.min(0.95, (rx - scene.r * 0.8) / Ltop));
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    // Sunflower over a disc: u across the bunch, w in depth.
    const rr = Math.sqrt((i + 0.5) / n);
    const a = i * golden + 0.4;
    const u = Math.cos(a) * rr;
    const w = Math.sin(a) * rr;
    // Outer balloons hang on shorter strings, so the rim droops: a dome.
    const L = Ltop * (1 - 0.17 * rr * rr - range(rng, 0, 0.04));
    const phi = u * spread;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    const dx = ux * c - uy * sn;
    const dy = ux * sn + uy * c;
    const z = w * scene.r * 1.5;
    const flat = Math.sqrt(Math.max(1, L * L - z * z));
    out.push({ x: K.x + dx * flat, y: K.y + dy * flat, z });
  }
  return out;
}

function makeBalloon(world: BalloonWorld, scene: BalloonScene, rng: Rng, at: { x: number; y: number; z: number }, color: number, small: boolean): Balloon {
  // Two smaller balloons on a desktop; on a phone every balloon keeps its full 34px+.
  const r = scene.r * (small && !scene.phone ? range(rng, 0.76, 0.82) : range(rng, scene.phone ? 1 : 0.93, 1.07));
  const len = Math.hypot(at.x - scene.knot.x, at.y - scene.knot.y, at.z);
  const b: Balloon = {
    id: world.nextId++,
    color,
    r,
    x: at.x,
    y: at.y,
    z: at.z,
    vx: 0,
    vy: 0,
    vz: 0,
    len,
    angle: Math.atan2(at.x - scene.knot.x, scene.knot.y - at.y),
    av: 0,
    spin: 0,
    state: "tied",
    t: 0,
    mx: 0,
    my: 0,
    mvx: 0,
    mvy: 0,
    bow: (rng.next() < 0.5 ? -1 : 1) * range(rng, 0.035, 0.065),
    ph1: rng.next() * Math.PI * 2,
    ph2: rng.next() * Math.PI * 2,
    chain: null,
  };
  const n = nubPoint(b);
  b.mx = (n.x + scene.knot.x) / 2;
  b.my = (n.y + scene.knot.y) / 2;
  return b;
}

export function createWorld(scene: BalloonScene, count: number, traits: WorldTraits, rng: Rng): BalloonWorld {
  const world: BalloonWorld = {
    balloons: [],
    scraps: [],
    limp: [],
    time: 0,
    nextEscape: range(rng, Math.max(6, traits.escapeMin * 0.5), traits.escapeMin),
    lastPop: -10,
    nextId: 1,
    wind: { p1: rng.next() * 6.28, p2: rng.next() * 6.28, p3: rng.next() * 6.28, t1: range(rng, 5.2, 6.8), t2: range(rng, 8.3, 11.5), t3: range(rng, 17, 26) },
    strain: 0,
    grab: null,
    pops: 0,
    escapes: 0,
  };
  // Colours dealt so neighbours differ: a shuffled cycle through the mix.
  const order = BALLOON_COLORS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const smallA = Math.floor(rng.next() * count);
  const smallB = (smallA + 1 + Math.floor(rng.next() * (count - 2))) % count;
  slots(scene, count, rng).forEach((s, i) => {
    world.balloons.push(makeBalloon(world, scene, rng, s, order[i % order.length], i === smallA || i === smallB));
  });
  return world;
}

/** Something is happening (a pop, an escape, a balloon growing in, debris falling): worth full frame rate. */
export function isBusy(world: BalloonWorld): boolean {
  if (world.grab || world.scraps.length || world.limp.length || Math.abs(world.strain) > 0.02) return true;
  for (const b of world.balloons) if (b.state !== "tied") return true;
  return false;
}

export function tiedCount(world: BalloonWorld): number {
  let n = 0;
  for (const b of world.balloons) if (b.state === "tied" || b.state === "grow") n++;
  return n;
}

/** The breeze as a share of buoyancy (sideways): three slow sines, with calm stretches. */
export function breeze(world: BalloonWorld, sway: number): number {
  const { p1, p2, p3, t1, t2, t3 } = world.wind;
  const t = world.time;
  const tau = Math.PI * 2;
  const base = 0.62 * Math.sin((tau * t) / t1 + p1) + 0.38 * Math.sin((tau * t) / t2 + p2);
  // The envelope breathes between calm (0.35) and full over ~20 s: rests in the sway.
  const env = 0.67 + 0.33 * Math.sin((tau * t) / t3 + p3);
  return 0.1 * sway * base * env;
}

// ---- actions ----------------------------------------------------------------------------

/** The front-most balloon under (x, y), or null. */
export function hitTest(world: BalloonWorld, x: number, y: number): Balloon | null {
  let best: Balloon | null = null;
  for (const b of world.balloons) {
    if (b.state === "pop") continue;
    const dx = x - b.x;
    const dy = y - b.y;
    const c = Math.cos(-b.angle);
    const s = Math.sin(-b.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const g = b.state === "grow" ? growScale(b) : 1;
    const rx = b.r * g * 1.15;
    const ry = b.r * 1.16 * g * 1.12;
    if ((lx / rx) ** 2 + (ly / ry) ** 2 <= 1 && (!best || b.z > best.z)) best = b;
  }
  return best;
}

/** Pops a balloon (at most one a second). Returns true if it popped. */
export function pop(world: BalloonWorld, id: number, scene: BalloonScene, rng: Rng): boolean {
  if (world.time - world.lastPop < 1) return false;
  const b = world.balloons.find((q) => q.id === id);
  if (!b || b.state === "pop") return false;
  world.lastPop = world.time;
  world.pops++;
  const wasTied = b.state === "tied" || b.state === "grow";
  b.state = "pop";
  b.t = 0;
  if (world.grab?.id === id) world.grab = null;
  const n = 3 + (rng.next() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + range(rng, -0.5, 0.5);
    const sp = range(rng, 110, 200) * (scene.r / 27);
    world.scraps.push({
      x: b.x + Math.cos(a) * b.r * 0.4,
      y: b.y + Math.sin(a) * b.r * 0.4,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      a: rng.next() * 6.28,
      va: range(rng, -9, 9),
      size: b.r * range(rng, 0.3, 0.42),
      color: b.color,
      t: 0,
      life: range(rng, 1.4, 1.9),
      shape: [0, 1, 2, 3, 4].map(() => range(rng, 0.55, 1)),
    });
  }
  const nub = nubPoint(b);
  if (wasTied) {
    world.limp.push({ chain: makeChain(scene.knot.x, scene.knot.y, nub.x, nub.y, 11), t: 0, life: 2.8 });
  } else if (b.chain) {
    // A free balloon's string just falls away with it.
    world.limp.push({ chain: b.chain, t: 0, life: 1.6 });
    b.chain = null;
  }
  return true;
}

/** The topmost tied balloon slips its knot. */
export function escape(world: BalloonWorld, scene: BalloonScene): boolean {
  let pick: Balloon | null = null;
  for (const b of world.balloons) {
    if (b.state !== "tied" || world.grab?.id === b.id) continue;
    if (!pick || b.y - b.r < pick.y - pick.r) pick = b;
  }
  if (!pick) return false;
  pick.state = "free";
  pick.t = 0;
  world.escapes++;
  const nub = nubPoint(pick);
  pick.chain = makeChain(nub.x, nub.y, scene.knot.x, scene.knot.y, 8);
  pick.spin = (pick.x > scene.knot.x ? 1 : -1) * 0.22;
  return true;
}

function growScale(b: Balloon): number {
  const k = Math.min(1, b.t / 1.4);
  return 0.3 + 0.7 * (1 - (1 - k) ** 3);
}

/** A new balloon rises into place from the knot. */
function respawn(world: BalloonWorld, scene: BalloonScene, rng: Rng): void {
  const used = new Map<number, number>();
  for (const b of world.balloons) if (b.state !== "pop") used.set(b.color, (used.get(b.color) ?? 0) + 1);
  let color = 0;
  let least = Infinity;
  BALLOON_COLORS.forEach((_, i) => {
    const u = (used.get(i) ?? 0) + rng.next() * 0.5;
    if (u < least) {
      least = u;
      color = i;
    }
  });
  const { cx, cy, rx, ry } = scene.bunch;
  const target = { x: cx + range(rng, -0.4, 0.4) * rx, y: cy + range(rng, -0.2, 0.4) * ry, z: range(rng, -0.6, 0.6) * scene.r };
  const b = makeBalloon(world, scene, rng, target, color, false);
  b.state = "grow";
  b.x = scene.knot.x + (target.x - scene.knot.x) * 0.25;
  b.y = scene.knot.y - scene.r * 0.9;
  world.balloons.push(b);
}

// ---- stepping ---------------------------------------------------------------------------

export interface StepInput {
  hand: Hand | null;
  /** Page scroll speed, px/s (+ = down). */
  scrollV: number;
}

/** One substep per 60 fps frame (two at 30 fps): the bunch is soft and slow, this is stable. */
const SUB = 1 / 60;

function substep(world: BalloonWorld, scene: BalloonScene, traits: WorldTraits, input: StepInput, dt: number): void {
  const s = scene.r / 27;
  const B = 520 * s; // buoyancy (px/s^2)
  const drag = 0.85;
  const K = scene.knot;
  const live = world.balloons;
  const wind = breeze(world, traits.sway);
  const strain = world.strain;
  // Scroll: down = strains up and leans back against its lean; up = sags.
  const lean = scene.lean - Math.max(0, strain) * 0.32 * Math.sign(scene.lean || 1);
  const sag = Math.min(1.5, Math.max(0, -strain) * 2.2);
  let gx = 0;
  let gy = 0;
  let gz = 0;
  let gn = 0;
  for (const b of live) {
    if (b.state !== "tied" && b.state !== "grow") continue;
    gx += b.x;
    gy += b.y;
    gz += b.z;
    gn++;
  }
  if (gn) {
    gx /= gn;
    gy /= gn;
    gz /= gn;
  }
  const grabbed = world.grab ? live.find((b) => b.id === world.grab?.id) : undefined;
  for (const b of live) {
    if (b.state === "pop") continue;
    let ax = 0;
    let ay = 0;
    let az = 0;
    if (b.state === "free") {
      // Rising at a steady speed: buoyancy against drag (terminal), drifting with the breeze.
      // (drag is folded in here: the free balloon skips the shared damping below)
      const vt = 38 * s;
      ay = (-vt - b.vy) * 1.1;
      ax = (wind * 60 * s + Math.sin(world.time * 0.7 + b.ph1) * 6 * s - b.vx) * 0.9;
      az = -b.vz;
    } else {
      const jx = Math.sin(world.time * 0.9 + b.ph1) * 0.6 + Math.sin(world.time * 0.43 + b.ph2) * 0.4;
      const jz = Math.sin(world.time * 0.67 + b.ph2) * 0.6 + Math.sin(world.time * 0.31 + b.ph1) * 0.4;
      ax = B * (lean + wind + 0.03 * jx);
      ay = -B * (1 - sag);
      az = B * 0.03 * jz;
      // The bunch keeps round: a weak pull toward its middle (sideways and in depth only).
      ax += (gx - b.x) * 0.3;
      az += (gz - b.z) * 0.6 - b.z * 1.2;
      ay += (gy - b.y) * 0.4;
      if (grabbed && grabbed !== b && world.grab) {
        // Strings tangled at the knot: the others come along a little.
        ax += (world.grab.x - grabbed.x) * 4;
        ay += (world.grab.y - grabbed.y) * 2;
      }
    }
    if (grabbed === b && world.grab) {
      ax += (world.grab.x - b.x) * 90 - b.vx * 11;
      ay += (world.grab.y - b.y) * 90 - b.vy * 11 + B;
    }
    b.vx += ax * dt;
    b.vy += ay * dt;
    b.vz += az * dt;
    const damp = b.state === "free" ? 1 : Math.exp(-drag * dt);
    b.vx *= damp;
    b.vy *= damp;
    b.vz *= damp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
  }
  // Constraints, a few rounds.
  const handR = 16 * s;
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      if (a.state === "pop") continue;
      const ga = a.state === "grow" ? growScale(a) : 1;
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        if (b.state === "pop") continue;
        const gb = b.state === "grow" ? growScale(b) : 1;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) / 1.12;
        const dz = b.z - a.z;
        const min = (a.r * ga + b.r * gb) * 0.9;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 1e-4;
        const push = ((min - d) / d) * 0.5 * 0.6;
        const px = dx * push;
        const py = dy * 1.12 * push;
        const pz = dz * push;
        // A balloon rising away is not knocked about by the bunch it leaves: the others make way.
        const ka = a.state === "free" ? 0 : b.state === "free" ? 2 : 1;
        const kb = b.state === "free" ? 0 : a.state === "free" ? 2 : 1;
        a.x -= px * ka;
        a.y -= py * ka;
        a.z -= pz * ka;
        b.x += px * kb;
        b.y += py * kb;
        b.z += pz * kb;
        // Latex on latex: soft, a little sticky.
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        if (rv < 0) {
          const imp = rv * 0.5 * 0.8;
          a.vx += nx * imp * ka;
          a.vy += ny * imp * ka;
          a.vz += nz * imp * ka;
          b.vx -= nx * imp * kb;
          b.vy -= ny * imp * kb;
          b.vz -= nz * imp * kb;
        }
      }
    }
    const stretch = 1 + Math.max(0, strain) * 0.05;
    for (const b of live) {
      if (b.state !== "tied" && b.state !== "grow") continue;
      // The string: never longer than its length (a tether, not a rod).
      const L = b.len * stretch;
      const dx = b.x - K.x;
      const dy = b.y - K.y;
      const dz = b.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
      if (d > L) {
        const k = L / d;
        b.x = K.x + dx * k;
        b.y = K.y + dy * k;
        b.z = dz * k;
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const vr = b.vx * nx + b.vy * ny + b.vz * nz;
        if (vr > 0) {
          b.vx -= nx * vr;
          b.vy -= ny * vr;
          b.vz -= nz * vr;
        }
      }
      // Under the navbar, above the letters, clear of faces (soft).
      const top = b.y - b.r * 1.16;
      if (top < scene.ceiling && world.grab?.id !== b.id) {
        b.y += (scene.ceiling - top) * 0.5;
        if (b.vy < 0) b.vy *= 0.5;
      }
      const floor = profileTop(scene.profile, b.x) - b.r * 0.2;
      const bottom = b.y + b.r * 1.16;
      if (bottom > floor && bottom - floor < b.r * 2.5) {
        b.y -= (bottom - floor) * 0.3;
        if (b.vy > 0) b.vy *= 0.6;
      }
      for (const f of scene.faces) {
        const fx = b.x - f.x;
        const fy = b.y - f.y;
        const fd = Math.hypot(fx, fy) || 1e-4;
        const m = f.r + b.r + 5;
        if (fd < m) {
          // Firm: a face, its hair and glasses are never covered (clothing below may be).
          const nx = fx / fd;
          const ny = fy / fd;
          b.x += nx * (m - fd) * 0.4;
          b.y += ny * (m - fd) * 0.4;
          const vin = b.vx * nx + b.vy * ny;
          if (vin < 0) {
            b.vx -= nx * vin;
            b.vy -= ny * vin;
          }
        }
      }
      // A flick throws a balloon at most about one bunch-width from the resting bunch, slowing
      // into a soft limit, so the bunch stays one bunch (a held balloon goes where it is pulled).
      if (world.grab?.id !== b.id) {
        const ox = b.x - scene.bunch.cx;
        const oy = b.y - scene.bunch.cy;
        const od = Math.hypot(ox, oy) || 1e-4;
        const soft = scene.bunch.rx * 1.5;
        const hard = scene.bunch.rx * 2.3;
        if (od > soft) {
          const nx = ox / od;
          const ny = oy / od;
          const k = Math.min(1, (od - soft) / (hard - soft));
          const vo = b.vx * nx + b.vy * ny;
          if (vo > 0) {
            b.vx -= nx * vo * (0.15 + 0.6 * k);
            b.vy -= ny * vo * (0.15 + 0.6 * k);
          }
          const to = Math.min(hard, od - (od - soft) * 0.06 * k);
          b.x = scene.bunch.cx + nx * to;
          b.y = scene.bunch.cy + ny * to;
        }
      }
    }
    // The hand pushes balloons aside (a cylinder through the bunch: depth does not save them).
    const h = input.hand;
    // Only a moving hand pushes: a hand that slows down over a balloon can take hold of it.
    const hs = h ? Math.min(1, Math.max(0, (Math.hypot(h.vx, h.vy) - 240 * s) / (420 * s))) : 0;
    if (h && hs > 0) {
      for (const b of live) {
        if (b.state === "pop" || world.grab?.id === b.id) continue;
        const dx = b.x - h.x;
        const dy = b.y - h.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const m = b.r * 1.02 + handR;
        if (d >= m) continue;
        const nx = dx / d;
        const ny = dy / d;
        const o = m - d;
        b.x += nx * o * 0.35 * hs;
        b.y += ny * o * 0.35 * hs;
        const hv = Math.max(0, h.vx * nx + h.vy * ny);
        const bv = b.vx * nx + b.vy * ny;
        const want = (Math.min(hv * 0.45, 320 * s) + o * 3) * hs;
        if (bv < want) {
          b.vx += nx * (want - bv) * 0.25;
          b.vy += ny * (want - bv) * 0.25;
        }
      }
    }
  }
}

/** Advances the world by dt seconds (fixed substeps). */
export function stepWorld(world: BalloonWorld, scene: BalloonScene, traits: WorldTraits, input: StepInput, dt: number, rng: Rng): void {
  const target = Math.max(-1, Math.min(1, input.scrollV / 1400));
  world.strain += (target - world.strain) * (1 - Math.exp(-dt / (Math.abs(target) > Math.abs(world.strain) ? 0.12 : 0.45)));
  let left = Math.min(0.1, dt);
  while (left > 1e-6) {
    const h = Math.min(SUB, left);
    left -= h;
    world.time += h;
    substep(world, scene, traits, input, h);
  }
  const s = scene.r / 27;
  // Visual tilt and the string's lagging midpoint (secondary motion).
  for (const b of world.balloons) {
    b.t += dt;
    if (b.state === "pop") continue;
    let want: number;
    if (b.state === "free") {
      // Turning slowly as it rises: a lazy swing either side.
      want = Math.sin(b.t * 0.55 + b.ph1) * 0.32 + b.spin * Math.min(1, b.t);
    } else {
      want = Math.atan2(b.x - scene.knot.x, scene.knot.y - b.y);
    }
    const k = b.state === "free" ? 3 : 30;
    const c = b.state === "free" ? 2.2 : 7;
    b.av += ((want - b.angle) * k - b.av * c) * dt;
    b.angle += b.av * dt;
    if (b.state !== "free") {
      const n = nubPoint(b);
      const tx = (n.x + scene.knot.x) / 2;
      const ty = (n.y + scene.knot.y) / 2;
      b.mvx += ((tx - b.mx) * 70 - b.mvx * 11) * dt;
      b.mvy += ((ty - b.my) * 70 - b.mvy * 11) * dt;
      b.mx += b.mvx * dt;
      b.my += b.mvy * dt;
    } else if (b.chain) {
      const n = nubPoint(b);
      stepChain(b.chain, dt, 240 * s, 2.2, n, scene, false);
    }
    if (b.state === "grow" && b.t >= 1.4) b.state = "tied";
  }
  // Popped balloons go after their quick shrink.
  world.balloons = world.balloons.filter((b) => !(b.state === "pop" && b.t > 0.1) && !(b.state === "free" && escapeAlpha(b, scene) <= 0) && !(b.state === "free" && b.y + b.r * 1.3 + (b.chain ? b.chain.seg * (b.chain.xs.length - 1) : 0) < -8));
  for (const sc of world.scraps) {
    sc.t += dt;
    const dmp = Math.exp(-2.6 * dt);
    sc.vx *= dmp;
    sc.vy = sc.vy * dmp + 760 * s * dt;
    sc.x += sc.vx * dt + Math.sin(sc.t * 9 + sc.a) * 12 * s * dt;
    sc.y += sc.vy * dt;
    sc.a += sc.va * dt;
  }
  world.scraps = world.scraps.filter((sc) => sc.t < sc.life);
  for (const l of world.limp) {
    l.t += dt;
    stepChain(l.chain, dt, 620 * s, 1.6, l.life > 2 ? scene.knot : null, scene, true);
  }
  world.limp = world.limp.filter((l) => l.t < l.life);
  // Escapes and refills.
  if (world.time >= world.nextEscape) {
    if (traits.autoEscape && tiedCount(world) >= 6) escape(world, scene);
    world.nextEscape = world.time + range(rng, traits.escapeMin, traits.escapeMax);
  }
  if (tiedCount(world) < MIN_TIED && !world.balloons.some((b) => b.state === "grow")) respawn(world, scene, rng);
}

/** Settles a fresh world (the first frame shows a composed bunch, not a launch). */
export function settle(world: BalloonWorld, scene: BalloonScene, traits: WorldTraits, seconds: number, rng: Rng): void {
  const keep = world.nextEscape;
  world.nextEscape = Infinity;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepWorld(world, scene, traits, { hand: null, scrollV: 0 }, 1 / 60, rng);
  world.nextEscape = keep + world.time;
  world.lastPop = world.time - 10;
}

/** Shifts and scales the world to a re-measured scene (resize, content streaming in). */
export function refit(world: BalloonWorld, from: BalloonScene, to: BalloonScene): void {
  const k = to.r / from.r;
  const ox = from.knot.x;
  const oy = from.knot.y;
  const mapX = (x: number) => to.knot.x + (x - ox) * k;
  const mapY = (y: number) => to.knot.y + (y - oy) * k;
  for (const b of world.balloons) {
    b.x = mapX(b.x);
    b.y = mapY(b.y);
    b.z *= k;
    b.r *= k;
    b.len *= k;
    b.mx = mapX(b.mx);
    b.my = mapY(b.my);
    if (b.chain) {
      for (let i = 0; i < b.chain.xs.length; i++) {
        b.chain.xs[i] = b.chain.px[i] = mapX(b.chain.xs[i]);
        b.chain.ys[i] = b.chain.py[i] = mapY(b.chain.ys[i]);
      }
      b.chain.seg *= k;
    }
  }
  world.limp = [];
  world.scraps = [];
}

export { growScale };
