/**
 * Marbles in a glass bowl: small-step position-based physics in the bowl's
 * cross-section. Pure; unit-tested.
 *
 * Units are bowl radii, origin at the bowl's centre, y down. The glass is a
 * thin circular shell, open at the top (the mouth) and flat inside at the
 * bottom; a marble touches it from either side. Outside the bowl the ground
 * is whatever `ground(x)` says (the logo's letter tops; Infinity = a gap to
 * fall through). A marble that falls past `floorY` is gone.
 */

/** Marble radius. */
export const MARBLE_R = 0.15;
/** The mouth: half its width, and how far above the centre it is. */
export const MOUTH = 0.6;
export const MOUTH_Y = -Math.sqrt(1 - MOUTH * MOUTH);
/** The flat of the bowl's inside bottom, and where the bowl's foot stands. */
export const INNER_FLOOR = 0.9;
export const FOOT_Y = 0.95;
const WALL = 0.03;
const GRAVITY = 56;
const SUBSTEPS = 8;
const BOUNCE_GLASS = 0.42;
const BOUNCE_MARBLE = 0.3;

export interface Marble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which glass (sprite) and its turn, for drawing. */
  kind: number;
  spin: number;
  /** Seconds since it last moved noticeably. */
  still: number;
}

export interface Bowl {
  marbles: Marble[];
  /** Hard contacts in the last step, with how hard the hardest was (a clink). */
  clink: number;
}

export interface World {
  /** The ground outside the bowl at x (bowl radii, y down); Infinity = nothing there. */
  ground: (x: number) => number;
  /** Below this a marble is removed. */
  floorY: number;
}

export const FLAT_WORLD: World = { ground: () => FOOT_Y, floorY: 6 };

export function createBowl(): Bowl {
  return { marbles: [], clink: 0 };
}

/** A marble let go above the mouth, `offset` (-1..1) across it. */
export function dropMarble(bowl: Bowl, offset: number, kind: number, fromY = -2.7): void {
  bowl.marbles.push({ x: Math.max(-1, Math.min(1, offset)) * (MOUTH - MARBLE_R - 0.06), y: fromY, vx: 0, vy: 2, kind, spin: 0, still: 0 });
}

/** Marbles resting inside the bowl. */
export function countInside(bowl: Bowl): number {
  let n = 0;
  for (const m of bowl.marbles) if (isInside(m)) n++;
  return n;
}

export function isInside(m: Marble): boolean {
  return Math.hypot(m.x, m.y) < 1 && m.y > MOUTH_Y - MARBLE_R;
}

/** A push on every marble near (x, y): the pointer stirring, a scroll's jolt. */
export function push(bowl: Bowl, x: number, y: number, reach: number, fx: number, fy: number): void {
  for (const m of bowl.marbles) {
    const d = Math.hypot(m.x - x, m.y - y);
    if (d > reach) continue;
    const k = 1 - d / reach;
    m.vx += fx * k;
    m.vy += fy * k;
    m.still = 0;
  }
}

function collideGlass(m: Marble, pre: { vx: number; vy: number }, bowl: Bowl): void {
  const d = Math.hypot(m.x, m.y) || 1e-6;
  const nx = m.x / d;
  const ny = m.y / d;
  // The shell exists below the mouth only.
  const onShell = ny > MOUTH_Y;
  const hit = (px: number, py: number, depth: number): void => {
    // Move out along (px, py) by depth and bounce.
    m.x += px * depth;
    m.y += py * depth;
    const vn = pre.vx * px + pre.vy * py;
    if (vn < -0.9) {
      m.vx -= (1 + BOUNCE_GLASS) * vn * px;
      m.vy -= (1 + BOUNCE_GLASS) * vn * py;
      bowl.clink = Math.max(bowl.clink, -vn);
    } else if (vn < 0) {
      m.vx -= vn * px;
      m.vy -= vn * py;
    }
  };
  if (onShell) {
    if (d < 1) {
      const over = d + MARBLE_R + WALL - 1;
      if (over > 0) hit(-nx, -ny, over);
    } else {
      const over = 1 + WALL + MARBLE_R - d;
      if (over > 0) hit(nx, ny, over);
    }
  }
  // The lip: a small bead at each end of the mouth.
  for (const sx of [-1, 1]) {
    const lx = sx * MOUTH;
    const dx = m.x - lx;
    const dy = m.y - MOUTH_Y;
    const dd = Math.hypot(dx, dy) || 1e-6;
    const over = MARBLE_R + WALL * 1.4 - dd;
    if (over > 0) hit(dx / dd, dy / dd, over);
  }
  // The flat inside bottom.
  if (d < 1 && m.y + MARBLE_R > INNER_FLOOR) hit(0, -1, m.y + MARBLE_R - INNER_FLOOR);
}

/** Advances the bowl by dt seconds. Returns false when every marble is at rest. */
export function stepBowl(bowl: Bowl, world: World, dt: number): boolean {
  const h = Math.min(0.05, dt) / SUBSTEPS;
  const ms = bowl.marbles;
  bowl.clink = 0;
  const from = ms.map((m) => [m.x, m.y] as const);
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const m of ms) {
      m.vy += GRAVITY * h;
      m.x += m.vx * h;
      m.y += m.vy * h;
    }
    // Marble against marble.
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) > 2 * MARBLE_R || Math.abs(dy) > 2 * MARBLE_R) continue;
        const d = Math.hypot(dx, dy) || 1e-6;
        const over = 2 * MARBLE_R - d;
        if (over <= 0) continue;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * over * 0.5;
        a.y -= ny * over * 0.5;
        b.x += nx * over * 0.5;
        b.y += ny * over * 0.5;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const jn = -(1 + (vn < -1.2 ? BOUNCE_MARBLE : 0)) * vn * 0.5;
          a.vx -= jn * nx;
          a.vy -= jn * ny;
          b.vx += jn * nx;
          b.vy += jn * ny;
          if (vn < -1.2) bowl.clink = Math.max(bowl.clink, -vn);
        }
      }
    }
    for (const m of ms) {
      const pre = { vx: m.vx, vy: m.vy };
      collideGlass(m, pre, bowl);
      // The ground outside the bowl.
      if (Math.hypot(m.x, m.y) >= 1) {
        const g = Math.min(world.ground(m.x - MARBLE_R * 0.5), world.ground(m.x + MARBLE_R * 0.5));
        const over = m.y + MARBLE_R - g;
        // Only from above: a marble already below a letter's top falls past it.
        if (over > 0 && over < MARBLE_R * 1.2) {
          m.y -= over;
          if (m.vy > 0.9) {
            bowl.clink = Math.max(bowl.clink, m.vy);
            m.vy = -m.vy * 0.36;
          } else if (m.vy > 0) m.vy = 0;
          // It rolls on, away from the bowl, losing a little.
          m.vx += Math.sign(m.x || 1) * 1.3 * h;
          m.vx *= 1 - 0.5 * h;
        }
      }
      // Glass on glass loses a little every touch, so the heap comes to rest.
      const damp = 1 - 2.4 * h;
      m.vx *= damp;
      m.vy *= 1 - 0.6 * h;
    }
  }
  let moving = false;
  for (let i = ms.length - 1; i >= 0; i--) {
    const m = ms[i];
    if (m.y > world.floorY) {
      ms.splice(i, 1);
      continue;
    }
    // How far it really went: a marble held in the heap keeps a little speed it never gets to use.
    const dx = m.x - from[i][0];
    const speed = Math.hypot(dx, m.y - from[i][1]) / Math.max(1e-4, dt);
    m.spin += dx / MARBLE_R;
    m.still = speed < 0.12 ? m.still + dt : 0;
    if (m.still < 0.5) moving = true;
  }
  return moving;
}

/** Fills a bowl with n marbles and lets them come to rest (the first frame, stills). */
export function settledBowl(n: number, world: World, rand: () => number, kinds: number): Bowl {
  const bowl = createBowl();
  for (let i = 0; i < n; i++) {
    dropMarble(bowl, rand() * 2 - 1, Math.floor(rand() * kinds), -1.2 - (i % 3) * 0.3);
    for (let k = 0; k < 16; k++) stepBowl(bowl, world, 1 / 60);
  }
  for (let k = 0; k < 240 && stepBowl(bowl, world, 1 / 60); k++);
  for (const m of bowl.marbles) m.spin = rand() * 6.28;
  return bowl;
}
