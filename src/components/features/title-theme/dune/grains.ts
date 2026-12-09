/**
 * A set of sand grains: homes, positions, velocities, and the per-frame step
 * (spring home, wind, hand, worm) taken from `sand-title.tsx` and
 * `sand-stage.tsx`, plus what the worm does to sand it is not touching: the
 * thump before it comes, the blast of its breach, and the floor it reshapes. Grains are stored grouped by fill, so drawing a set is one
 * path and one fill per tone.
 */

/** Fastest a grain moves, CSS px per frame. */
const MAX_SPEED = 22;
/** Radius, in CSS pixels, of the push around a mouse pointer. */
export const POINTER_RADIUS = 110;
const POINTER_SQ = POINTER_RADIUS * POINTER_RADIUS;

export interface GrainSet {
  count: number;
  homeX: Float32Array;
  homeY: Float32Array;
  posX: Float32Array;
  posY: Float32Array;
  velX: Float32Array;
  velY: Float32Array;
  seed: Float32Array;
  /** Each fill group's end index (groups are contiguous). */
  buckets: { end: number; fill: string }[];
  /** Grains not at home after the last step. */
  unsettled: number;
  /**
   * Floor sand only: how much of the floor's rise and fall each grain follows
   * (1 on the surface, less toward the foot of the drift). Null: none.
   */
  ride: Float32Array | null;
}

/**
 * A set from homes, each grain assigned to one of `fills` by `groupOf`. Grains
 * start at home; `seeds` are kept with their grain.
 */
export function grainSet(
  homeX: Float32Array,
  homeY: Float32Array,
  seeds: Float32Array,
  groupOf: Uint8Array,
  fills: readonly string[]
): GrainSet {
  const count = homeX.length;
  const sizes = new Uint32Array(fills.length);
  for (let i = 0; i < count; i += 1) sizes[groupOf[i]] += 1;
  const cursor = new Uint32Array(fills.length);
  const buckets: { end: number; fill: string }[] = [];
  let end = 0;
  fills.forEach((fill, group) => {
    cursor[group] = end;
    end += sizes[group];
    buckets.push({ end, fill });
  });
  const set: GrainSet = {
    count,
    homeX: new Float32Array(count),
    homeY: new Float32Array(count),
    posX: new Float32Array(count),
    posY: new Float32Array(count),
    velX: new Float32Array(count),
    velY: new Float32Array(count),
    seed: new Float32Array(count),
    buckets,
    unsettled: 0,
    ride: null,
  };
  for (let i = 0; i < count; i += 1) {
    const slot = cursor[groupOf[i]]++;
    set.homeX[slot] = homeX[i];
    set.homeY[slot] = homeY[i];
    set.seed[slot] = seeds[i];
  }
  set.posX.set(set.homeX);
  set.posY.set(set.homeY);
  return set;
}

export const EMPTY_SET: GrainSet = grainSet(
  new Float32Array(0),
  new Float32Array(0),
  new Float32Array(0),
  new Uint8Array(0),
  []
);

/** Move every grain of the set (home and position) by a whole number of pixels. */
export function shiftSet(set: GrainSet, dx: number, dy: number) {
  for (let i = 0; i < set.count; i += 1) {
    set.homeX[i] += dx;
    set.homeY[i] += dy;
    set.posX[i] += dx;
    set.posY[i] += dy;
  }
}

/** The worm's segments this frame, in canvas space, for collisions. */
export interface WormBody {
  count: number;
  x: Float32Array;
  y: Float32Array;
  r: Float32Array;
  velX: Float32Array;
  velY: Float32Array;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A thump: sand within `radius` hops once (set for a single frame). */
export interface Quake {
  x: number;
  y: number;
  radius: number;
  kick: number;
}

/** A pressure ring travelling out from a breach: sand it passes is shoved outward. */
export interface Blast {
  x: number;
  y: number;
  /** The ring's radius this frame, and half its thickness. */
  r: number;
  band: number;
  power: number;
  /** A thump's ring: it runs along the floor and leaves the logo alone. */
  low?: boolean;
}

/** The floor's height changes, in columns `bin` px wide from `left` (see floor.ts). */
export interface Ground {
  left: number;
  bin: number;
  cols: number;
  lift: Float32Array;
  wave: Float32Array;
}

export interface Forces {
  /** Spring toward home, per frame. 0: the wind has it. */
  hold: number;
  /** Wind strength, 0 to 1, and its sway. */
  gust: number;
  sway: number;
  /** Time, for the sway. */
  now: number;
  pointerX: number;
  pointerY: number;
  worm: WormBody | null;
  /** How hard the worm's body shoves sand aside (1: the guide's push). */
  wormPush: number;
  quake: Quake | null;
  blast: Blast | null;
  /** Followed by sets that have `ride`. */
  ground: Ground | null;
  /** Sand blown past this x waits there (plus up to 160px, per grain). */
  wall: number;
  /** Vertical bounds for loose sand. */
  ceiling: number;
  floor: number;
}

/** One frame for every grain of the set. Returns how many are still moving. */
export function stepSet(set: GrainSet, f: Forces): number {
  const { homeX, homeY, posX, posY, velX, velY, seed } = set;
  const { hold, gust, sway, now, pointerX, pointerY, worm, wall, ceiling, floor } = f;
  const { wormPush, quake, blast } = f;
  const ride = set.ride;
  const ground = ride ? f.ground : null;
  const blastIn = blast ? Math.max(0, blast.r - blast.band) ** 2 : 0;
  const blastOut = blast ? (blast.r + blast.band) ** 2 : 0;
  // A different sand hops on every thump.
  const shuffle = quake ? (now * 0.013) % 1 : 0;
  let moving = 0;
  let unsettled = 0;
  for (let i = 0; i < set.count; i += 1) {
    const s = seed[i];
    let px = posX[i];
    let py = posY[i];
    const hx = homeX[i];
    let hy = homeY[i];
    if (ground && ride) {
      let col = ((hx - ground.left) / ground.bin) | 0;
      if (col < 0) col = 0;
      else if (col >= ground.cols) col = ground.cols - 1;
      hy -= (ground.lift[col] + ground.wave[col]) * ride[i];
    }
    const myWall = wall + s * 160;
    // Waiting off the right edge in a full wind: nothing to do.
    if (hold === 0 && px >= myWall) {
      unsettled += 1;
      continue;
    }
    // Each grain has its own stiffness, so the sand gathers over a moment.
    const grip = hold * (0.6 + s * 0.8);
    let ax = (hx - px) * grip;
    let ay = (hy - py) * grip;
    if (gust > 0) {
      ax += gust * (0.5 + s * 1.3);
      ay += gust * (Math.sin(now * 0.0016 + s * 40) * sway - 0.12);
    }

    const dx = px - pointerX;
    const dy = py - pointerY;
    const distSq = dx * dx + dy * dy;
    if (distSq < POINTER_SQ && distSq > 0.01) {
      const dist = Math.sqrt(distSq);
      const push = (1 - dist / POINTER_RADIUS) * 2.6;
      ax += (dx / dist) * push;
      ay += (dy / dist) * push;
    }

    if (worm && px > worm.left && px < worm.right && py > worm.top && py < worm.bottom) {
      // Every other segment is plenty: they overlap by more than half.
      for (let j = 0; j < worm.count; j += 2) {
        const reach = worm.r[j] * 1.2;
        const wx = px - worm.x[j];
        const wy = py - worm.y[j];
        const wSq = wx * wx + wy * wy;
        if (wSq < reach * reach) {
          const dist = Math.sqrt(wSq) + 0.01;
          const push = 1 - dist / reach;
          ax += ((wx / dist) * push * 1.3 + worm.velX[j] * push * 0.12) * wormPush;
          ay += ((wy / dist) * push * 1.3 + worm.velY[j] * push * 0.12) * wormPush;
        }
      }
    }

    if (quake) {
      const qx = px - quake.x;
      const qy = py - quake.y;
      if (qx > -quake.radius && qx < quake.radius && qy > -quake.radius && qy < quake.radius) {
        const reach = 1 - Math.sqrt(qx * qx + qy * qy) / quake.radius;
        if (reach > 0) {
          const pick = (s * 7.31 + shuffle) % 1;
          ay -= quake.kick * reach * (0.25 + 1.25 * pick);
          ax += quake.kick * reach * 0.5 * (((s * 3.17 + shuffle) % 1) - 0.5);
        }
      }
    }

    if (blast) {
      const bx = px - blast.x;
      const by = py - blast.y;
      const bSq = bx * bx + by * by;
      if (bSq > blastIn && bSq < blastOut && bSq > 0.01) {
        const dist = Math.sqrt(bSq);
        const push = blast.power * (1 - Math.abs(dist - blast.r) / blast.band) * (0.5 + s);
        ax += (bx / dist) * push;
        // Thrown sand goes up before it goes anywhere.
        ay += (by / dist) * push - push * 0.25;
      }
    }

    // Close to home the sand stops quickly instead of trembling there.
    const near = hold > 0 && Math.abs(hx - px) + Math.abs(hy - py) < 4;
    const drag = near ? 0.72 : 0.86;
    let vx = (velX[i] + ax) * drag;
    let vy = (velY[i] + ay) * drag;
    // Sand blown back in streams home; it never jumps the gap in one frame.
    if (vx > MAX_SPEED) vx = MAX_SPEED;
    else if (vx < -MAX_SPEED) vx = -MAX_SPEED;
    if (vy > MAX_SPEED) vy = MAX_SPEED;
    else if (vy < -MAX_SPEED) vy = -MAX_SPEED;
    px += vx;
    py += vy;
    if (px > myWall) {
      px = myWall;
      vx = 0;
    }
    if (py < ceiling) py = ceiling;
    else if (py > floor) py = floor;

    // Settled: snap home so the sand stays pixel-sharp.
    if (
      hold > 0 &&
      Math.abs(hx - px) < 0.25 &&
      Math.abs(hy - py) < 0.25 &&
      Math.abs(vx) < 0.08 &&
      Math.abs(vy) < 0.08
    ) {
      px = hx;
      py = hy;
      vx = 0;
      vy = 0;
    } else {
      unsettled += 1;
      if (Math.abs(vx) + Math.abs(vy) > 0.02) moving += 1;
    }
    velX[i] = vx;
    velY[i] = vy;
    posX[i] = px;
    posY[i] = py;
  }
  set.unsettled = unsettled;
  return moving;
}

/**
 * Draw the set: one path and one fill per tone. A grain at home sits on its
 * pixel cell (`cell` px); a loose one is drawn at `loose` px where it is.
 * Grains past `maxX` (blown off the canvas) are skipped.
 */
export function drawSet(
  ctx: CanvasRenderingContext2D,
  set: GrainSet,
  cell: number,
  loose: number,
  maxX: number
) {
  const { homeX, homeY, posX, posY } = set;
  let i = 0;
  for (const bucket of set.buckets) {
    if (bucket.end === i) continue;
    ctx.fillStyle = bucket.fill;
    ctx.beginPath();
    for (; i < bucket.end; i += 1) {
      const px = posX[i];
      if (px > maxX) continue;
      const py = posY[i];
      const hx = homeX[i];
      const hy = homeY[i];
      if (Math.abs(hx - px) < 0.35 && Math.abs(hy - py) < 0.35) {
        ctx.rect(Math.round(hx), Math.round(hy), cell, cell);
      } else {
        ctx.rect(px, py, loose, loose);
      }
    }
    ctx.fill();
  }
}
