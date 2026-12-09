/**
 * What the worm does to the sand. Each frame the body's segments are read
 * against the floor:
 * - a segment just under the surface carries a mound over it (the bow wave
 *   that runs ahead of a breach), with sand hopping off its crest;
 * - where the body cuts the surface, sand is thrown: up and along the body
 *   where it comes out, out to both sides where it goes in, and the floor is
 *   dug out there by what was thrown;
 * - the moment the head breaks out (or dives) is a burst, a crater with a rim,
 *   dust, and a pressure ring that shoves every grain it passes, the logo's
 *   included;
 * - every segment comes up loaded with sand, which pours off its rings in
 *   streams until it has run out.
 * And before it comes at all, the thumps: the surface hops, a ring runs out.
 *
 * All of it is plain arithmetic on typed arrays; the caller steps and draws
 * the spray and the floor.
 */

import { addLift, addWave, clearWave, groundAt, type Floor } from "./floor";
import type { Blast, WormBody } from "./grains";
import { CLUMP, DUST, GRAIN, emit, type Spray } from "./spray";

/** How fast a blast ring runs out, px a frame, and where it ends. */
const RING_SPEED = 13;
const RING_END = 460;
const RING_BAND = 56;
/** Sand thrown per segment at a cut, per px the body moves. */
const CUT_RATE = 1.5;
/** Sand pouring off one loaded segment, per frame. */
const POUR_RATE = 1.0;
/** A segment's load of sand runs out at this rate, per frame. */
const POUR_KEEP = 0.99;
/** One thrown grain is this much floor, px of column height. */
export const HEAP = 0.16;
/** The body radius the amounts and speeds here were tuned at; a smaller worm throws less, less far. */
const TUNED_RADIUS = 21;
/** The body's pace, px a frame, past which it throws no more sand, no faster. */
const MAX_PACE = 5;

function sizeOf(radius: number): number {
  return Math.min(1.25, Math.max(0.2, radius / TUNED_RADIUS));
}

export interface Breach {
  /** Each segment's depth under the surface last frame (NaN: not known). */
  prevDepth: Float32Array;
  /** Sand each segment still carries, 0 to 1. */
  load: Float32Array;
  rings: Blast[];
  random: () => number;
}

export function createBreach(segments: number, random: () => number = Math.random): Breach {
  return {
    prevDepth: new Float32Array(segments).fill(Number.NaN),
    load: new Float32Array(segments),
    rings: [],
    random,
  };
}

/** The worm is gone from the patch: forget where its segments were. */
export function forgetWorm(breach: Breach) {
  breach.prevDepth.fill(Number.NaN);
  breach.load.fill(0);
}

export interface BreachScene {
  floor: Floor | null;
  /** The sand line where there is no floor to ask. */
  lineY: number;
  spray: Spray;
  /** The worm's body radius. */
  radius: number;
  /** How much sand to throw: 1 on a desktop, less on phones and when frames run long. */
  amount: number;
  dust: boolean;
}

function hash(n: number): number {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

function tone(random: () => number): number {
  const v = random();
  return v < 0.16 ? 0 : v < 0.6 ? 1 : 2;
}

function dustCloud(scene: BreachScene, random: () => number, x: number, y: number, count: number, spread: number) {
  if (!scene.dust) return;
  for (let k = 0; k < count; k += 1) {
    const angle = -Math.PI * random();
    const speed = 0.4 + random() * 4.6;
    emit(
      scene.spray,
      x + (random() - 0.5) * spread,
      y - random() * spread * 0.35,
      Math.cos(angle) * speed * 1.3,
      Math.sin(angle) * speed,
      110 + Math.floor(random() * 130),
      DUST,
      0
    );
  }
}

/**
 * The head breaks the surface at (x, y) moving (vx, vy): a fan of sand along
 * its heading, a low crown to both sides, clumps, dust, a crater with a rim,
 * and the ring. `out`: it is coming out (true) or going in.
 */
function burst(breach: Breach, scene: BreachScene, x: number, y: number, vx: number, vy: number, out: boolean) {
  const { random } = breach;
  const { spray, radius } = scene;
  const speed = Math.hypot(vx, vy);
  // A worm creeping with the scroll throws less than one at full pace.
  const size = sizeOf(radius);
  const force = Math.min(1.25, Math.max(0.4, speed / (2.6 * size)));
  const amount = scene.amount * force * size;
  const reach = Math.sqrt(force * size);
  const heading = out && speed > 0.05 ? Math.atan2(vy, vx) : -Math.PI / 2;

  const fan = Math.round((out ? 1150 : 260) * amount);
  for (let k = 0; k < fan; k += 1) {
    // Most of the sand is a slow, thick column; a little of it is thrown far.
    const far = random();
    // The sand thrown hardest goes straightest.
    // One part in three goes straight up: the column over the hole.
    const column = out && k % 3 === 0;
    const angle = column
      ? -Math.PI / 2 + (random() - random()) * 0.42
      : heading + (random() - random()) * (out ? 0.95 - 0.5 * far : 0.7);
    const v = (1.7 + (column ? 7.6 : 6.6) * Math.pow(far, 2.3)) * reach;
    emit(
      spray,
      x + (random() - 0.5) * radius * 2.6,
      y - random() * radius * 0.6,
      Math.cos(angle) * v + vx * 0.4,
      Math.sin(angle) * v + (out ? vy * 0.3 : -1),
      200,
      random() < 0.09 ? CLUMP : GRAIN,
      tone(random)
    );
  }
  // The crown: sand shouldered out low to both sides.
  const crown = Math.round((out ? 320 : 560) * amount);
  for (let k = 0; k < crown; k += 1) {
    const side = random() < 0.5 ? -1 : 1;
    const lift = (out ? 0.3 : 0.55) + random() * 0.75;
    const far = random();
    const v = (1.8 + (out ? 4.2 : 5.6) * far * far) * reach;
    emit(
      spray,
      x + side * radius * (0.6 + random() * 0.9),
      y - random() * 3,
      side * Math.cos(lift) * v + vx * 0.35,
      -Math.sin(lift) * v,
      200,
      random() < 0.06 ? CLUMP : GRAIN,
      tone(random)
    );
  }
  dustCloud(scene, random, x, y, Math.round(260 * amount), radius * 5);

  if (scene.floor) {
    addLift(scene.floor, x, -radius * 0.3 * force, radius * 2);
    addLift(scene.floor, x - radius * 2.8, radius * 0.16 * force, radius * 2.4);
    addLift(scene.floor, x + radius * 2.8, radius * 0.16 * force, radius * 2.4);
  }
  breach.rings.push({ x, y, r: radius, band: RING_BAND, power: (out ? 2.6 : 1.7) * force });
}

/** One frame of the worm against the sand. The body is in canvas space. */
export function wormHitsSand(breach: Breach, body: WormBody, scene: BreachScene) {
  const { prevDepth, load, random } = breach;
  const { floor, spray, radius } = scene;
  const size = sizeOf(radius);
  const amount = scene.amount * size;
  // Thrown sand goes as far as the worm is big.
  const carry = Math.sqrt(size);
  const last = body.count - 1;
  if (floor) clearWave(floor);

  for (let j = 0; j < body.count; j += 1) {
    const sx = body.x[j];
    const sy = body.y[j];
    const r = body.r[j];
    if (floor && (sx < floor.left - r || sx > floor.left + floor.cols * floor.bin + r)) {
      prevDepth[j] = Number.NaN;
      continue;
    }
    const ground = floor ? groundAt(floor, sx) : scene.lineY;
    const depth = sy - ground;
    // A worm dragged fast by the scroll throws no harder than one at full pace.
    const pace = Math.hypot(body.velX[j], body.velY[j]);
    const rein = pace > MAX_PACE ? MAX_PACE / pace : 1;
    const vx = body.velX[j] * rein;
    const vy = body.velY[j] * rein;
    const speed = pace * rein;
    const before = prevDepth[j];
    prevDepth[j] = depth;

    // Through the surface since the last frame (its top out, or its front in).
    const edge = r;
    if (before > edge && depth <= edge) {
      load[j] = 1;
      if (j === 0) burst(breach, scene, sx, ground, vx, vy, true);
    } else if (before <= -edge && depth > -edge) {
      if (j === 0) {
        burst(breach, scene, sx, ground, vx, vy, false);
      } else if (j === last) {
        // The tail goes under: the hole falls in on itself.
        dustCloud(scene, random, sx, ground, Math.round(160 * amount), radius * 4);
        if (floor) addLift(floor, sx, -radius * 0.12, radius * 2.2);
      }
    }
    if (depth > r) load[j] = 0;

    // Under the surface: the sand rides up over it, wherever it runs under the
    // floor (the worm's own way down is steep; the ridge is the sand's answer).
    if (floor && depth > 0) {
      const near = j < 10 ? 1 : 1 - (j - 10) / (body.count - 10);
      const lean = vx >= 0 ? 1 : -1;
      addWave(floor, sx + lean * r * 0.4, r * (j < 8 ? 1.5 : 0.6) * near, r * 2.6, lean);
      const froth = j < 6 && speed > 0.25 ? Math.floor(4 * amount * near + random()) : 0;
      for (let k = 0; k < froth; k += 1) {
        emit(
          spray,
          sx + lean * r * random() * 1.2,
          ground - r * 0.9 * near,
          vx * 0.9 + (random() - 0.4) * lean * 1.6 * carry,
          -(0.6 + random() * 2.6) * carry,
          120,
          GRAIN,
          tone(random)
        );
      }
    }

    // Cutting the surface: sand goes where the body sends it.
    if (depth > -r * 0.9 && depth < r * 0.9 && speed > 0.12) {
      const want = CUT_RATE * amount * speed * (r / radius);
      const count = Math.floor(want + random());
      const rising = vy < 0;
      for (let k = 0; k < count; k += 1) {
        const side = random() < 0.5 ? -1 : 1;
        const far = random();
        emit(
          spray,
          sx + side * r * (0.55 + random() * 0.6),
          ground - random() * 4,
          rising
            ? vx * (0.6 + random() * 0.9) + side * (0.4 + 2.2 * far * far) * carry
            : vx * 0.45 + side * (0.9 + 3.4 * far * far) * carry,
          rising
            ? vy * (0.5 + random() * 0.9) - (0.6 + 2.6 * random() * random()) * carry
            : -(0.9 + speed * 0.5 + 3 * random() * random()) * carry,
          200,
          random() < 0.05 ? CLUMP : GRAIN,
          tone(random)
        );
      }
      if (count > 0 && floor) addLift(floor, sx, -HEAP * count * 0.4, r * 2);
      if (scene.dust && random() < 0.5 * amount) dustCloud(scene, random, sx, ground, 1, r * 2);
    }

    // Above the sand and still carrying some: it pours off the rings.
    if (depth < -r * 0.2 && load[j] > 0.03) {
      const want = POUR_RATE * amount * load[j] * (0.5 + 0.3 * speed) * (j === 0 ? 2.5 : 1);
      const count = Math.floor(want + random());
      for (let k = 0; k < count; k += 1) {
        // The same few places on each ring, so the sand runs in streams.
        const spout = hash(j * 3 + Math.floor(random() * 3));
        const angle = -Math.PI / 2 + (spout - 0.5) * 2.5 + (random() - 0.5) * 0.12;
        emit(
          spray,
          sx + Math.cos(angle) * r * 0.96,
          sy + Math.sin(angle) * r * 0.96,
          vx * 0.5 + Math.cos(angle) * (0.35 + random() * 0.5),
          vy * 0.35 + 0.1 + random() * 0.4,
          200,
          random() < 0.03 ? CLUMP : GRAIN,
          1 + (random() < 0.45 ? 1 : 0)
        );
      }
      load[j] *= POUR_KEEP;
    }
  }
}

/** The worm has left: nothing rides under the surface any more. */
export function settleWave(floor: Floor | null) {
  if (floor) clearWave(floor);
}

/** Advance the blast rings one frame; returns the one to apply (the strongest), or null. */
export function stepRings(breach: Breach): Blast | null {
  let best: Blast | null = null;
  for (let i = breach.rings.length - 1; i >= 0; i -= 1) {
    const ring = breach.rings[i];
    ring.r += RING_SPEED;
    ring.power *= 0.93;
    if (ring.r > RING_END || ring.power < 0.04) {
      breach.rings.splice(i, 1);
      continue;
    }
    if (!best || ring.power > best.power) best = ring;
  }
  return best;
}

/**
 * A thump at (x, y) on the surface, `power` 0 to 1: sand jumps off the floor
 * around it and a weak ring runs out. (The hop of the sand that has a home is
 * the caller's `Quake`.)
 */
export function thump(breach: Breach, scene: BreachScene, x: number, y: number, power: number) {
  const { random } = breach;
  const spread = scene.radius * (4 + 5 * power);
  const count = Math.round(190 * power * scene.amount * sizeOf(scene.radius));
  for (let k = 0; k < count; k += 1) {
    const offset = (random() - random()) * spread;
    const px = x + offset;
    const near = 1 - Math.abs(offset) / spread;
    emit(
      scene.spray,
      px,
      scene.floor ? groundAt(scene.floor, px) : y,
      (random() - 0.5) * 0.9,
      -(0.8 + 3.1 * random() * power * near) * Math.sqrt(sizeOf(scene.radius)),
      120,
      GRAIN,
      tone(random)
    );
  }
  breach.rings.push({ x, y, r: 6, band: RING_BAND * 0.7, power: 0.9 * power, low: true });
}
