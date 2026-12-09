/**
 * How the Snitch flies: a small state machine over a damped spring.
 *
 * The body always chases a target point with a stiff, slightly under-damped
 * spring, so a new target reads as a dart (huge acceleration, a snap stop and
 * a tiny overshoot), and a target switched mid-flight bends the path into an
 * abrupt zig. Hovering, the target jitters (fast small noise plus the odd
 * twitch), which gives the film's "hanging in the air, never still" look.
 *
 * Plans are queues of legs. Idle, it hovers in the empty space, darts between
 * spots, zigzags, glides behind the title, zips across the hero, and now and
 * then leaves for a while. A pointer that comes near makes it flee (with a
 * reaction delay, and less reliably once it is tired, which is when it can be
 * caught); a catch freezes it for the reward sequence; scroll scares it.
 *
 * Pure: time, pointer and layout come in as arguments; randomness comes from
 * the seeded `rng`, so tests can replay a flight.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A spot the Snitch may hover at, and how much it likes it. */
export interface Anchor extends Point {
  weight: number;
}

export interface Scene {
  width: number;
  height: number;
  anchors: readonly Anchor[];
  /** The title logo, canvas space (null: none measured). */
  logo: Box | null;
  /** Body radius at depth 1, CSS px. */
  radius: number;
}

export type Mode = "away" | "hover" | "dart" | "caught";

interface Leg extends Point {
  depth: number;
  /** Spring stiffness (1/s^2) and damping ratio. */
  k: number;
  zeta: number;
  /** Move on to the next leg after this long, even if not there yet. */
  ms: number;
  /** Behind the title: the logo is redrawn over the body. */
  behind?: boolean;
  /** Leaves the hero: becomes "away" once it is off the canvas. */
  exit?: boolean;
}

export interface Flight {
  mode: Mode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Acceleration last step (px/s^2): drives the bank. */
  ax: number;
  ay: number;
  depth: number;
  behind: boolean;
  /** Current spring target. */
  tx: number;
  ty: number;
  k: number;
  zeta: number;
  depthTarget: number;
  legs: Leg[];
  legUntil: number;
  /** Hover: the anchor and when the hover ends. */
  hoverX: number;
  hoverY: number;
  hoverUntil: number;
  twitchX: number;
  twitchY: number;
  nextTwitch: number;
  jitterSeed: number;
  /** Pointer game. */
  fatigue: number;
  tauntUntil: number;
  evadeAt: number;
  /** Away until this time, then it comes back. */
  awayUntil: number;
  /** When the current visit ends on its own. */
  visitUntil: number;
  caughtAt: number;
  catchX: number;
  catchY: number;
}

export interface Traits {
  /** Multiplies every absence. */
  absence: number;
  /** Multiplies how long a visit lasts. */
  visit: number;
}

export type Rng = () => number;

/** mulberry32: small, fast, seedable. */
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

const between = (rng: Rng, lo: number, hi: number) => lo + (hi - lo) * rng();

/** The reward sequence after a catch, ms (draw.ts times its beats on this). */
export const CAUGHT_MS = 4300;
const MAX_SPEED = 3400;
const EVADE_RADIUS = 125;
const POINTER_FRESH_MS = 320;

export function createFlight(now: number, firstDelayMs: number, rng: Rng): Flight {
  return {
    mode: "away",
    x: -200,
    y: -200,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    depth: 1,
    behind: false,
    tx: -200,
    ty: -200,
    k: 600,
    zeta: 0.7,
    depthTarget: 1,
    legs: [],
    legUntil: 0,
    hoverX: 0,
    hoverY: 0,
    hoverUntil: 0,
    twitchX: 0,
    twitchY: 0,
    nextTwitch: 0,
    jitterSeed: rng() * 100,
    fatigue: 0,
    tauntUntil: 0,
    evadeAt: 0,
    awayUntil: now + firstDelayMs,
    visitUntil: 0,
    caughtAt: 0,
    catchX: 0,
    catchY: 0,
  };
}

/**
 * A random anchor, weighted, preferring spots between `minDist` and `maxDist`
 * from `from`, and (when `flee` is given) spots on the far side of it.
 */
export function pickAnchor(
  rng: Rng,
  anchors: readonly Anchor[],
  from: Point,
  minDist: number,
  maxDist: number,
  flee?: Point
): Anchor | null {
  if (!anchors.length) return null;
  let total = 0;
  const w = anchors.map((a) => {
    const d = Math.hypot(a.x - from.x, a.y - from.y);
    let s = a.weight * (d >= minDist && d <= maxDist ? 1 : 0.04);
    if (flee) {
      const away = Math.hypot(a.x - flee.x, a.y - flee.y);
      s *= away < 180 ? 0.01 : Math.min(4, away / 160);
    }
    total += s;
    return s;
  });
  if (total <= 0) return anchors[Math.floor(rng() * anchors.length)] ?? null;
  let r = rng() * total;
  for (let i = 0; i < anchors.length; i++) {
    r -= w[i];
    if (r <= 0) return anchors[i];
  }
  return anchors[anchors.length - 1];
}

function plan(f: Flight, now: number, legs: Leg[]): void {
  f.legs = legs;
  f.mode = "dart";
  nextLeg(f, now);
}

function nextLeg(f: Flight, now: number): void {
  const leg = f.legs.shift();
  if (!leg) return;
  f.tx = leg.x;
  f.ty = leg.y;
  f.k = leg.k;
  f.zeta = leg.zeta;
  f.depthTarget = leg.depth;
  f.behind = leg.behind ?? false;
  f.legUntil = now + leg.ms;
  if (leg.exit) f.legs.unshift({ ...leg, ms: 2500 });
}

function dart(a: Point, quick = false): Leg {
  return { x: a.x, y: a.y, depth: 1, k: quick ? 1250 : 720, zeta: quick ? 0.72 : 0.6, ms: quick ? 160 : 420 };
}

/** A point beyond the canvas edge in the direction it is heading (or a random edge). */
function exitPoint(rng: Rng, s: Scene, from: Point, dirX?: number): Point {
  const right = dirX !== undefined ? dirX > 0 : rng() < 0.5;
  return { x: right ? s.width + 160 : -160, y: Math.max(40, Math.min(s.height - 40, from.y + between(rng, -160, 120))) };
}

function exitLeg(p: Point): Leg {
  return { x: p.x, y: p.y, depth: 1, k: 520, zeta: 0.85, ms: 2500, exit: true };
}

function startHover(f: Flight, now: number, rng: Rng): void {
  f.mode = "hover";
  f.hoverX = f.tx;
  f.hoverY = f.ty;
  f.hoverUntil = now + between(rng, 600, 2200);
  f.k = 520;
  f.zeta = 0.5;
  f.depthTarget = 1;
  f.behind = false;
  f.nextTwitch = now + between(rng, 250, 900);
}

/** What it does after a hover: dart, zigzag, glide behind the title, zip across, or leave. */
function chooseNext(f: Flight, now: number, s: Scene, rng: Rng): void {
  const here = { x: f.x, y: f.y };
  if (now > f.visitUntil) {
    plan(f, now, [exitLeg(exitPoint(rng, s, here))]);
    f.awayUntil = -1; // set when it actually leaves
    return;
  }
  const r = rng();
  const logo = s.logo;
  if (r < 0.13 && logo && logo.width > 60) {
    // Behind the title: in at one side at depth, glide across the letters, out.
    const fromLeft = here.x < logo.left + logo.width / 2;
    const y = logo.top + logo.height * between(rng, 0.3, 0.7);
    const a = { x: fromLeft ? logo.left - 30 : logo.left + logo.width + 30, y };
    const b = { x: fromLeft ? logo.left + logo.width + 34 : logo.left - 34, y: y + between(rng, -20, 20) };
    const out = pickAnchor(rng, s.anchors, b, 80, 400) ?? here;
    plan(f, now, [
      { x: a.x, y: a.y, depth: 0.74, k: 700, zeta: 0.75, ms: 380, behind: true },
      { x: b.x, y: b.y, depth: 0.7, k: 70, zeta: 1, ms: 1300, behind: true },
      dart(out),
    ]);
    return;
  }
  if (r < 0.3) {
    // Zigzag: three short legs at sharp angles, then a stop.
    const legs: Leg[] = [];
    let p: Point = here;
    for (let i = 0; i < 3; i++) {
      const next = pickAnchor(rng, s.anchors, p, 70, 260) ?? p;
      legs.push(dart(next, i < 2));
      p = next;
    }
    plan(f, now, legs);
    return;
  }
  if (r < 0.38) {
    // Zips across and out; back in a moment.
    plan(f, now, [exitLeg(exitPoint(rng, s, here, here.x < s.width / 2 ? 1 : -1))]);
    f.awayUntil = -2;
    return;
  }
  const a = pickAnchor(rng, s.anchors, here, 140, 560);
  if (a) plan(f, now, [dart(a)]);
  else f.hoverUntil = now + 800;
}

function enter(f: Flight, now: number, s: Scene, rng: Rng, t: Traits): void {
  const fromLeft = rng() < 0.5;
  f.x = fromLeft ? -60 : s.width + 60;
  f.y = between(rng, s.height * 0.15, s.height * 0.6);
  f.vx = fromLeft ? 900 : -900;
  f.vy = between(rng, -200, 200);
  f.depth = 1;
  f.visitUntil = now + between(rng, 11000, 22000) * t.visit;
  const a = pickAnchor(rng, s.anchors, { x: fromLeft ? 0 : s.width, y: f.y }, 120, 700);
  if (!a) {
    f.mode = "away";
    f.awayUntil = now + 3000;
    return;
  }
  plan(f, now, [dart(a)]);
}

/** Pointer near: flee (after a reaction delay), or, once tired, taunt and stay catchable. */
function pointerGame(f: Flight, now: number, s: Scene, rng: Rng, pointer: PointerState | null): void {
  if (!pointer || f.mode === "caught" || f.mode === "away" || f.behind) return;
  if (now - pointer.movedAt > POINTER_FRESH_MS) return;
  if (now < f.tauntUntil) return;
  const d = Math.hypot(pointer.x - f.x, pointer.y - f.y);
  if (f.evadeAt > 0) {
    if (now < f.evadeAt) return;
    f.evadeAt = 0;
    evade(f, now, s, rng, pointer);
    return;
  }
  if (d > EVADE_RADIUS) return;
  const chance = Math.max(0.3, 1 - 0.24 * f.fatigue);
  if (rng() < chance) {
    f.evadeAt = now + between(rng, 60, 140);
  } else {
    // Tired: a cheeky little hop to one side, then it holds still for a beat.
    f.tauntUntil = now + 1400;
    const side = rng() < 0.5 ? -1 : 1;
    const hop = { x: f.x + side * between(rng, 12, 24), y: f.y - between(rng, 6, 16) };
    plan(f, now, [{ ...dart(hop, true), ms: 120 }]);
    f.fatigue = Math.max(0, f.fatigue - 1.2);
  }
}

/** Flee from a point: a sideways jink, then the best spot on the far side. */
export function evade(f: Flight, now: number, s: Scene, rng: Rng, from: Point): void {
  if (f.mode === "caught" || f.mode === "away") return;
  const dx = f.x - from.x;
  const dy = f.y - from.y;
  const d = Math.hypot(dx, dy) || 1;
  const side = rng() < 0.5 ? -1 : 1;
  const jink = {
    x: f.x + (dx / d) * 50 + (-dy / d) * side * between(rng, 40, 80),
    y: f.y + (dy / d) * 50 + (dx / d) * side * between(rng, 40, 80),
  };
  const far = pickAnchor(rng, s.anchors, f, 200, 900, from);
  plan(f, now, far ? [dart(jink, true), dart(far)] : [dart(jink, true)]);
  f.fatigue += 1;
}

/** Scroll: a nudge makes it jump to a new spot; a big scroll sends it away. */
export function scare(f: Flight, now: number, s: Scene, rng: Rng, strength: number): void {
  if (f.mode === "caught" || f.mode === "away") return;
  if (strength > 1) {
    plan(f, now, [exitLeg(exitPoint(rng, s, f))]);
    f.awayUntil = -2;
    return;
  }
  if (f.mode !== "hover") return;
  const a = pickAnchor(rng, s.anchors, f, 100, 500);
  if (a) plan(f, now, [dart({ x: f.x + between(rng, -50, 50), y: f.y + between(rng, -40, 20) }, true), dart(a)]);
}

/**
 * A click or tap at (x, y): a catch when it lands on the body while the
 * Snitch is not streaking past (hovering, or a slow part of a dart). `slack`
 * widens the target (fingers are blunt).
 */
export function tryCatch(f: Flight, now: number, x: number, y: number, radius: number, slack: number): boolean {
  if (f.mode !== "hover" && f.mode !== "dart") return false;
  if (f.behind) return false;
  if (Math.hypot(f.vx, f.vy) > 1100) return false;
  if (Math.hypot(x - f.x, y - f.y) > radius * f.depth + slack) return false;
  f.mode = "caught";
  f.caughtAt = now;
  f.catchX = f.x;
  f.catchY = f.y;
  f.legs = [];
  f.behind = false;
  f.depthTarget = 1;
  return true;
}

export interface PointerState extends Point {
  movedAt: number;
}

/** True while it is on the canvas and moving (the loop can stop otherwise). */
export function isActive(f: Flight): boolean {
  return f.mode !== "away";
}

/** Advance the flight by dt seconds. */
export function stepFlight(
  f: Flight,
  dt: number,
  now: number,
  s: Scene,
  rng: Rng,
  t: Traits,
  pointer: PointerState | null
): void {
  if (f.mode === "away") {
    if (now >= f.awayUntil && f.awayUntil >= 0) enter(f, now, s, rng, t);
    else return;
  }
  f.fatigue = Math.max(0, f.fatigue - dt * 0.12);

  if (f.mode === "caught") {
    const since = now - f.caughtAt;
    // Held in the hand: it struggles in three pulses, then goes still.
    const struggle = since > 300 && since < 1100 ? Math.sin((since - 300) / 42) * 2.2 : 0;
    f.tx = f.catchX + struggle;
    f.ty = f.catchY + Math.abs(struggle) * 0.4;
    f.k = 1600;
    f.zeta = 0.9;
    if (since >= CAUGHT_MS) {
      // Free again: it bolts off the hero.
      plan(f, now, [dart({ x: f.x + between(rng, -30, 30), y: f.y - 30 }, true), exitLeg(exitPoint(rng, s, f))]);
      f.awayUntil = -3;
      f.fatigue = 0;
    }
  } else {
    pointerGame(f, now, s, rng, pointer);
    if (f.mode === "dart") {
      const close = Math.hypot(f.tx - f.x, f.ty - f.y) < 6 && Math.hypot(f.vx, f.vy) < 140;
      if (close || now >= f.legUntil) {
        if (f.legs.length) nextLeg(f, now);
        else startHover(f, now, rng);
      }
    } else if (f.mode === "hover") {
      if (now >= f.nextTwitch) {
        if (rng() < 0.3) {
          // A hop: it re-perches a little way off, the Snitch's restless shuffle.
          // Only to another free spot, so a hop never lands on the title.
          const hop = pickAnchor(rng, s.anchors, { x: f.hoverX, y: f.hoverY }, 25, 80);
          if (hop) {
            f.hoverX = hop.x;
            f.hoverY = hop.y;
          }
        } else {
          f.twitchX = between(rng, -14, 14);
          f.twitchY = between(rng, -10, 10);
        }
        f.nextTwitch = now + between(rng, 280, 950);
      }
      const decay = Math.exp(-dt * 9);
      f.twitchX *= decay;
      f.twitchY *= decay;
      const tt = now / 1000 + f.jitterSeed;
      const jx = 2.2 * Math.sin(tt * 13.1) + 1.3 * Math.sin(tt * 23.7 + 1.7) + 3.2 * Math.sin(tt * 1.9);
      const jy = 1.8 * Math.sin(tt * 11.3 + 0.6) + 1.2 * Math.sin(tt * 27.1) + 4 * Math.sin(tt * 1.55 + 2);
      f.tx = f.hoverX + jx + f.twitchX;
      f.ty = f.hoverY + jy + f.twitchY;
      if (now >= f.hoverUntil && now >= f.tauntUntil) chooseNext(f, now, s, rng);
    }
  }

  // The spring.
  const c = 2 * f.zeta * Math.sqrt(f.k);
  const ax = f.k * (f.tx - f.x) - c * f.vx;
  const ay = f.k * (f.ty - f.y) - c * f.vy;
  f.vx += ax * dt;
  f.vy += ay * dt;
  const sp = Math.hypot(f.vx, f.vy);
  if (sp > MAX_SPEED) {
    f.vx *= MAX_SPEED / sp;
    f.vy *= MAX_SPEED / sp;
  }
  f.ax = ax;
  f.ay = ay;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  f.depth += (f.depthTarget - f.depth) * (1 - Math.exp(-dt * 7));

  // Off the canvas on an exit leg: gone, until the next visit.
  const margin = s.radius * 6;
  const off = f.x < -margin || f.x > s.width + margin || f.y < -margin || f.y > s.height + margin;
  if (off && f.mode === "dart" && f.legs.some((l) => l.exit)) {
    const short = f.awayUntil === -2 || f.awayUntil === -3;
    f.mode = "away";
    f.legs = [];
    f.vx = 0;
    f.vy = 0;
    f.awayUntil = now + (short ? between(rng, 600, 1600) : between(rng, 2500, 5500)) * t.absence;
  }
}
