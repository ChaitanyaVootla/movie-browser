/**
 * Sand thrown by the worm: loose grains with no home. They fly as heavy sand
 * does (a ballistic arc, a little air, one short hop where they come down),
 * land on the floor, add to it where they fall, slide a moment down its slope
 * and are gone into it. Clumps fall a little harder; dust is the fine part that
 * hangs and goes downwind.
 *
 * A fixed pool, written round-robin (the oldest grain gives way), stepped and
 * drawn in one pass each: one path per tone.
 */

import { BONE, SAND, mixRgb } from "./drift";
import { deposit, type Floor } from "./floor";

export const GRAIN = 0;
export const CLUMP = 1;
export const DUST = 2;

const AIR = 0;
const HOPPED = 1;
const REST = 2;
/** Frames a landed grain is still seen sliding before it is part of the floor. */
const REST_FRAMES = 26;
/** Slower than this (px a frame, squared) a grain is a dot, not a streak. */
const STREAK_SQ = 7;

const DEEP: readonly [number, number, number] = [168, 128, 84];
/** Flying sand, three tones; then landed sand, and dust thick and thin. */
const FILLS = [
  `rgba(${mixRgb(BONE, SAND, 0.3)}, 0.95)`,
  `rgba(${mixRgb(BONE, SAND, 0.85)}, 0.85)`,
  `rgba(${mixRgb(SAND, DEEP, 0.75)}, 0.8)`,
  `rgba(${mixRgb(BONE, SAND, 0.8)}, 0.5)`,
  `rgba(${mixRgb(BONE, SAND, 0.7)}, 0.42)`,
  `rgba(${mixRgb(BONE, SAND, 0.7)}, 0.2)`,
] as const;
const REST_FILL = 3;
const DUST_THICK = 4;
const DUST_THIN = 5;
export const TONES = 3;
/** Dust is fine specks, and one in three is also a soft puff: the body of the cloud. */
const PUFF_SHARE = 0.26;
const PUFF_PX = 32;
let puff: HTMLCanvasElement | null = null;

function puffSprite(): HTMLCanvasElement | null {
  if (puff) return puff;
  const canvas = document.createElement("canvas");
  canvas.width = PUFF_PX;
  canvas.height = PUFF_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = PUFF_PX / 2;
  const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
  const rgb = mixRgb(SAND, DEEP, 0.35);
  glow.addColorStop(0, `rgba(${rgb}, 0.075)`);
  glow.addColorStop(0.5, `rgba(${rgb}, 0.028)`);
  glow.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, PUFF_PX, PUFF_PX);
  puff = canvas;
  return canvas;
}

export interface Spray {
  cap: number;
  x: Float32Array;
  y: Float32Array;
  velX: Float32Array;
  velY: Float32Array;
  /** Frames left; 0 is a free slot. */
  life: Int16Array;
  kind: Uint8Array;
  tone: Uint8Array;
  state: Uint8Array;
  /** Fixed per slot: size and bounce differ from grain to grain. */
  seed: Float32Array;
  cursor: number;
  /** Grains alive after the last step, dust included; and those that are sand (they can still land). */
  live: number;
  sand: number;
}

export function createSpray(cap: number, random: () => number = Math.random): Spray {
  const seed = new Float32Array(cap);
  for (let i = 0; i < cap; i += 1) seed[i] = random();
  return {
    cap,
    x: new Float32Array(cap),
    y: new Float32Array(cap),
    velX: new Float32Array(cap),
    velY: new Float32Array(cap),
    life: new Int16Array(cap),
    kind: new Uint8Array(cap),
    tone: new Uint8Array(cap),
    state: new Uint8Array(cap),
    seed,
    cursor: 0,
    live: 0,
    sand: 0,
  };
}

export function emit(
  spray: Spray,
  x: number,
  y: number,
  velX: number,
  velY: number,
  life: number,
  kind: number,
  tone: number
) {
  if (spray.cap === 0) return;
  const i = spray.cursor;
  spray.cursor = (i + 1) % spray.cap;
  spray.x[i] = x;
  spray.y[i] = y;
  spray.velX[i] = velX;
  spray.velY[i] = velY;
  spray.life[i] = life;
  spray.kind[i] = kind;
  spray.tone[i] = tone;
  spray.state[i] = AIR;
}

export function clearSpray(spray: Spray) {
  spray.life.fill(0);
  spray.live = 0;
  spray.sand = 0;
}

export interface SprayEnv {
  /** Px a frame, each frame. */
  gravity: number;
  /** Downwind drift the dust takes up, px a frame. */
  wind: number;
  /** The floor sand lands on; null: it falls past `fadeY` and is gone. */
  floor: Floor | null;
  /** How much one landed grain raises its column, px. */
  heap: number;
  fadeY: number;
  /** Sand outside these is dropped. */
  left: number;
  right: number;
  bottom: number;
}

/** One frame for all the thrown sand. Returns how many grains are alive. */
export function stepSpray(spray: Spray, env: SprayEnv): number {
  const { x, y, velX, velY, life, kind, state, seed } = spray;
  const { gravity, wind, floor, heap, fadeY } = env;
  let live = 0;
  let sand = 0;
  for (let i = 0; i < spray.cap; i += 1) {
    if (life[i] <= 0) continue;
    let left = life[i] - 1;
    let px = x[i];
    let py = y[i];
    let vx = velX[i];
    let vy = velY[i];
    const s = seed[i];

    if (kind[i] === DUST) {
      // Stopped by the air within a moment, then carried, sinking slowly.
      vx += (wind * (0.5 + s) - vx) * 0.035;
      vy = vy * 0.94 + 0.012 + Math.sin(left * 0.05 + s * 40) * 0.008;
      px += vx;
      py += vy;
      if (floor) {
        const col = Math.floor((px - floor.left) / floor.bin);
        if (col >= 0 && col < floor.cols && py > floor.surf[col]) {
          py = floor.surf[col];
          if (left > 18) left = 18;
        }
      }
    } else if (state[i] === REST) {
      // On the floor: a short slide downhill, riding the surface.
      px += vx;
      vx *= 0.82;
      if (floor) {
        const col = Math.floor((px - floor.left) / floor.bin);
        if (col >= 0 && col < floor.cols) py = floor.surf[col];
      }
    } else {
      vy += kind[i] === CLUMP ? gravity * 1.12 : gravity;
      vx = vx * 0.994 + wind * 0.006;
      vy *= 0.994;
      px += vx;
      py += vy;
      // Past the floor's ends the ground carries on level.
      const at = floor ? Math.floor((px - floor.left) / floor.bin) : -1;
      const col = floor ? (at < 0 ? 0 : at >= floor.cols ? floor.cols - 1 : at) : -1;
      if (floor) {
        const ground = floor.surf[col];
        if (py >= ground && vy > 0) {
          const before = floor.surf[col > 0 ? col - 1 : col];
          const after = floor.surf[col < floor.cols - 1 ? col + 1 : col];
          // Positive: the floor falls away to the right.
          const slope = (after - before) / (2 * floor.bin);
          py = ground;
          if (state[i] === AIR && vy > 2.2) {
            // Heavy sand: most of the fall is lost in one short hop.
            vy = -vy * (0.14 + 0.14 * s);
            vx = vx * 0.5 + slope * 0.8;
            state[i] = HOPPED;
          } else {
            if (at === col) deposit(floor, col, kind[i] === CLUMP ? heap * 3 : heap);
            state[i] = REST;
            vx = vx * 0.3 + slope * 1.1;
            vy = 0;
            if (left > REST_FRAMES) left = REST_FRAMES;
          }
        }
      } else if (py > fadeY && left > 9) {
        left = 9;
      }
    }

    if (px < env.left || px > env.right || py > env.bottom) left = 0;
    x[i] = px;
    y[i] = py;
    velX[i] = vx;
    velY[i] = vy;
    life[i] = left;
    if (left > 0) {
      live += 1;
      if (kind[i] !== DUST) sand += 1;
    }
  }
  spray.live = live;
  spray.sand = sand;
  return live;
}

/**
 * Draw the thrown sand: fast grains as short streaks along their flight, slow
 * ones as dots, each tone as one path. `cheap` drops the streaks and the dust.
 */
export function drawSpray(ctx: CanvasRenderingContext2D, spray: Spray, cheap: boolean) {
  if (spray.live === 0) return;
  const { x, y, velX, velY, life, kind, tone, state, seed } = spray;
  const dots: Path2D[] = FILLS.map(() => new Path2D());
  const streaks: Path2D[] = [];
  for (let t = 0; t < TONES; t += 1) streaks.push(new Path2D());
  let streaked = false;
  const sprite = cheap ? null : puffSprite();
  for (let i = 0; i < spray.cap; i += 1) {
    if (life[i] <= 0) continue;
    const px = x[i];
    const py = y[i];
    if (kind[i] === DUST) {
      if (cheap) continue;
      const left = life[i];
      if (sprite && seed[i] < PUFF_SHARE) {
        // The cloud swells as it thins.
        const size = 30 + (1 - Math.min(1, left / 220)) * 50 + seed[i] * 40;
        ctx.globalAlpha = left > 120 ? 1 : left / 120;
        ctx.drawImage(sprite, px - size / 2, py - size / 2, size, size);
      } else {
        dots[left > 70 ? DUST_THICK : DUST_THIN].rect(px, py, 1, 1);
      }
      continue;
    }
    if (state[i] === REST) {
      dots[REST_FILL].rect(px, py - 1, 1, 1);
      continue;
    }
    if (kind[i] === CLUMP) {
      const size = seed[i] < 0.3 ? 3 : 2;
      dots[tone[i]].rect(px - 1, py - 1, size, size);
      continue;
    }
    const vx = velX[i];
    const vy = velY[i];
    if (!cheap && vx * vx + vy * vy > STREAK_SQ) {
      const path = streaks[tone[i]];
      path.moveTo(px, py);
      path.lineTo(px - vx * 0.55, py - vy * 0.55);
      streaked = true;
    } else {
      const size = seed[i] < 0.3 ? 2 : 1;
      dots[tone[i]].rect(px, py, size, size);
    }
  }
  ctx.globalAlpha = 1;
  for (let f = 0; f < FILLS.length; f += 1) {
    ctx.fillStyle = FILLS[f];
    ctx.fill(dots[f]);
  }
  if (streaked) {
    ctx.lineWidth = 1.25;
    ctx.lineCap = "butt";
    for (let t = 0; t < TONES; t += 1) {
      ctx.strokeStyle = FILLS[t];
      ctx.stroke(streaks[t]);
    }
  }
}
