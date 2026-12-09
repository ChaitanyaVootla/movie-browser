/**
 * What happens to the letters: the snap (Infinity War), the return and Tony's
 * snap (Endgame), the hand's lifts and the scroll. Owns the letter states, the
 * per-cell "gone" marks and the flakes; the runner owns the page, the clock
 * and the canvas.
 *
 * Coordinates are logo-local device px (the logo bitmap's own pixels). Times
 * are `performance.now()` ms.
 */

import { FLAG_EDGE, FLAG_TOP } from "./cells";
import {
  ALPHA_STEPS,
  ASH_STEPS,
  EASE_IN_OUT,
  EASE_OUT,
  MODE_PATH,
  clearPool,
  createPool,
  drawFlakes,
  release,
  spawnFree,
  spawnPath,
  stepFlakes,
  type FlakePool,
} from "./flakes";
import {
  GLOW_PAD,
  TONES,
  charCell,
  clearCell,
  emptyLetter,
  letterGlow,
  restoreCell,
  restoreLetter,
  type LogoModel,
} from "./logo-model";
import { pickHalfByRow, scrollThresholds, snapTimes, sortedByTime, type Rng } from "./order";
import type { SnapVariant } from "./params";

const WHOLE = 0;
const SNAPPING = 1;
const GONE = 2;
const RETURNING = 3;
const ARRIVING = 4;

/** Cell marks. */
const PRESENT = 0;
const ASH = 1;
const LIFTED = 2;
const INCOMING = 3;

export const DISSOLVE_MS = 2200;
export const AWAY_MS = 5000;
const RETURN_MS = 1300;
const SETTLE_GLOW_MS = 560;
const FLASH_MS = 520;
const LIFT_COOLDOWN_MS = 180;
/** How far (share of the snap) the grey of the ash runs ahead of the flaking. */
const CHAR_LEAD = 0.1;

/** Ash and its fine dust: brown-grey for the snap, a cooler grey for the return. */
const ASH_RGB: Record<SnapVariant, readonly [number, number, number]> = {
  snap: [52, 45, 40],
  return: [104, 102, 110],
};
const DUST_RGB: Record<SnapVariant, readonly [number, number, number]> = {
  snap: [112, 101, 92],
  return: [176, 172, 182],
};
/** Endgame's warm light: the settle glow and Tony's flash (Stark red-gold). */
export const WARM_RGB: readonly [number, number, number] = [255, 150, 82];

/** The dust motes' tone index (after the logo's own tones). */
const DUST_TONE = TONES;

export interface SceneOptions {
  variant: SnapVariant;
  dpr: number;
  /** Free flakes thin out between these x (logo-local device px). */
  fadeX0: number;
  fadeX1: number;
  rng: Rng;
  /** Governor level 2: half the flakes, no dust. */
  cheap: () => boolean;
  /**
   * Most flakes one snap sends off. The cells are finer than that (a fine,
   * ragged front), so when there are more cells than this only a share of them
   * leave as a flake, a little bigger; the rest just go.
   */
  flakeBudget: number;
}

export interface Scene {
  /** Infinity War: half the letters to ash now. False if one is already under way. */
  snap(now: number): boolean;
  /** Endgame: start half there and bring the rest home. */
  intro(now: number): void;
  /** The hand over a letter: a few flakes lift off its top and fall back. */
  liftAt(x: number, y: number, now: number): boolean;
  /** Three or four flakes off one letter (Endgame's quiet sign of life). */
  liftSomewhere(now: number): void;
  /** Endgame: Tony's snap. */
  ring(now: number): boolean;
  /** Infinity War: the page has scrolled to `p` (0..1 of the range). */
  scrollTo(p: number, now: number): void;
  /** Endgame: the page moved by `delta` CSS px this frame; loose flakes trail. */
  trail(delta: number, dt: number): void;
  step(now: number, dt: number, canReturn: boolean): void;
  draw(ctx: CanvasRenderingContext2D, ox: number, oy: number, now: number): void;
  /** Something is moving: keep the frame loop going. */
  busy(): boolean;
  /** The plain image would be wrong: some letter is not whole. */
  needsCanvas(): boolean;
  /** The snap is waiting (letters gone, nothing moving): when to wake, or -1. */
  wakeAt(): number;
  /** The snap cycle (dissolve, away, return) is under way. */
  cycling(): boolean;
  /** Everything whole, no flakes. */
  reset(): void;
  flakeCount(): number;
  /** Called when a snap cycle has fully returned. */
  onCycleEnd: (() => void) | null;
}

function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

function mix(a: readonly number[], b: readonly number[], t: number): string {
  const c = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `${c(0)}, ${c(1)}, ${c(2)}`;
}

export function createScene(model: LogoModel, o: SceneOptions): Scene {
  const { cells, letters, toneOf } = model;
  const n = letters.length;
  const { dpr, rng, variant } = o;
  const size = cells.size;

  const state = new Uint8Array(n);
  const alpha = new Float32Array(n).fill(1);
  const fadeAt = new Float64Array(n);
  const fadeLen = new Float32Array(n).fill(RETURN_MS);
  const glowAt = new Float64Array(n).fill(-1);
  const glowLen = new Float32Array(n).fill(SETTLE_GLOW_MS);
  const glowFlash = new Uint8Array(n);
  const incoming = new Int32Array(n);
  /** Endgame's return: a leading cell's flake also brings home the cells up to here. */
  const groupEnd = new Int32Array(cells.count);
  const liftedAt = new Float64Array(n).fill(-Infinity);
  const gone = new Uint8Array(cells.count);
  let goneCount = 0;
  /** Cells put back on a timer (scroll settling, or arrivals the pool had no room for). */
  let queue: { cell: number; at: number }[] = [];

  // The snap cycle.
  let phase: "idle" | "dissolve" | "away" | "return" = "idle";
  let cycleStart = 0;
  let awayUntil = 0;
  let chosen: Uint8Array = new Uint8Array(n);
  let order: Int32Array = new Int32Array(0);
  let cursor = 0;
  let charCursor = 0;
  let times: Float32Array = new Float32Array(0);

  // Scroll (Infinity War).
  const scrollSeed = Math.floor(rng() * 1e9);
  const thresholds = variant === "snap" ? scrollThresholds(cells, model.width, scrollSeed) : new Float32Array(0);
  const scrollOrder = variant === "snap" ? sortedByTime(thresholds) : new Int32Array(0);
  const letterMin = new Float32Array(n).fill(1);
  for (let i = 0; i < thresholds.length; i += 1) {
    const k = cells.letter[i];
    if (thresholds[i] < letterMin[k]) letterMin[k] = thresholds[i];
  }
  const scrolled = new Uint8Array(n);
  let scrollCursor = 0;
  let scrollP = 0;

  // Flakes: enough for every cell plus its dust.
  const pool: FlakePool = createPool(Math.ceil(cells.count * 1.6) + 400);
  const toneRgb = [...model.tones, DUST_RGB[variant]];
  const ashRgb = ASH_RGB[variant];
  const fills: string[] = [];
  for (let t = 0; t < toneRgb.length; t += 1) {
    for (let a = 0; a < ASH_STEPS; a += 1) {
      const ash = a / (ASH_STEPS - 1);
      const rgb = mix(toneRgb[t], ashRgb, t === DUST_TONE ? ash * 0.6 : ash * 0.94);
      for (let s = 0; s < ALPHA_STEPS; s += 1) {
        const op = ((s + 1) / ALPHA_STEPS) * (1 - 0.22 * ash);
        fills.push(`rgba(${rgb}, ${op.toFixed(3)})`);
      }
    }
  }
  const charFill = `rgba(${ashRgb.join(", ")}, 0.55)`;
  const scratch = {
    order: new Int32Array(pool.cap),
    keys: new Int32Array(pool.cap),
    counts: new Int32Array(fills.length),
    starts: new Int32Array(fills.length),
  };

  function mark(i: number, to: number) {
    const was = gone[i];
    if (was === to) return;
    if (was === PRESENT) goneCount += 1;
    if (to === PRESENT) goneCount -= 1;
    gone[i] = to;
  }

  const centreX = (i: number) => cells.x[i] + size / 2;
  const centreY = (i: number) => cells.y[i] + size / 2;
  const flakeSize = () => size * (0.85 + rng() * 0.8);

  /** Share of released cells that leave as a flake, and how much bigger they are for it. */
  let share = 1;
  let grow = 1;
  function setShare(cellsGoing: number) {
    share = Math.min(1, o.flakeBudget / Math.max(1, cellsGoing)) * (o.cheap() ? 0.5 : 1);
    grow = Math.min(1.25, 1 / Math.sqrt(Math.max(0.1, share)));
  }

  /** One cell to ash, carried off by the wind (or just gone, past the flake budget). */
  function toAsh(i: number, kick: number) {
    clearCell(model, i);
    mark(i, ASH);
    const cheap = o.cheap();
    if (share < 1 && rng() > share) return;
    spawnFree(
      pool,
      centreX(i),
      centreY(i),
      rng() * 18 * dpr * kick,
      -(3 + rng() * 12) * dpr * kick,
      flakeSize() * grow,
      toneOf[i],
      3.2 + rng() * 2.4,
      0.28 + rng() * 0.2,
      1,
      rng,
      i
    );
    if (!cheap && rng() < 0.25) {
      spawnFree(
        pool,
        centreX(i) + (rng() - 0.5) * size,
        centreY(i),
        (10 + rng() * 25) * dpr,
        -(8 + rng() * 16) * dpr,
        dpr * (0.9 + rng() * 0.9),
        DUST_TONE,
        1.4 + rng() * 1.6,
        0.2,
        1,
        rng
      );
    }
  }

  /** A cell's flake came home (or its timer ran out). */
  function land(i: number, now: number) {
    const k = cells.letter[i];
    const st = state[k];
    const scrolledAway = variant === "snap" && thresholds[i] < scrollP;
    if (gone[i] === INCOMING) {
      // An arriving flake brings its whole group of cells home.
      const end = Math.max(i + 1, groupEnd[i]);
      for (let j = i; j < end; j += 1) {
        if (gone[j] !== INCOMING) continue;
        restoreCell(model, j);
        mark(j, PRESENT);
        incoming[k] -= 1;
      }
      if (st === ARRIVING && incoming[k] <= 0) {
        state[k] = WHOLE;
        glowAt[k] = now;
        glowLen[k] = SETTLE_GLOW_MS;
        glowFlash[k] = 0;
      }
    } else if (gone[i] === LIFTED && (st === WHOLE || st === RETURNING) && !scrolledAway) {
      restoreCell(model, i);
      mark(i, PRESENT);
    } else if (gone[i] === LIFTED) {
      mark(i, ASH);
    }
  }

  /** Flakes in flight from these letters fall loose (the letter is going). */
  function loosen(isChosen: (k: number) => boolean) {
    for (let j = 0; j < pool.count; j += 1) {
      const c = pool.cell[j];
      if (pool.mode[j] !== MODE_PATH || c < 0 || !isChosen(cells.letter[c])) continue;
      release(pool, j, 2.5 + rng() * 1.5);
      mark(c, ASH);
    }
  }

  function windEnv(dt: number, now: number) {
    const boost = variant === "snap" ? scrollP : 0;
    return {
      dt,
      time: now / 1000,
      windX: (variant === "snap" ? 82 + 170 * boost : 8) * dpr,
      windY: (variant === "snap" ? -30 - 40 * boost : 0) * dpr,
      turb: (variant === "snap" ? 11 : 6) * dpr,
      grip: variant === "snap" ? 0.7 + 1.5 * boost : 2.4,
      fadeX0: o.fadeX0,
      fadeX1: o.fadeX1,
      ashTime: variant === "snap" ? 1.1 : 0.8,
    };
  }

  function glowAlpha(k: number, now: number): number {
    if (glowAt[k] < 0) return 0;
    const t = (now - glowAt[k]) / glowLen[k];
    if (t >= 1) {
      glowAt[k] = -1;
      return 0;
    }
    if (glowFlash[k]) {
      // Tony's flash: up at once, held ~120 ms, then gone.
      if (t < 0.06) return t / 0.06;
      if (t < 0.23) return 1;
      const d = (t - 0.23) / 0.77;
      return (1 - d) * (1 - d) * 0.9;
    }
    if (t < 0.14) return (t / 0.14) * 0.85;
    const d = (t - 0.14) / 0.86;
    return (1 - d) * (1 - d) * 0.85;
  }

  function pickLetter(x: number, y: number): number {
    const m = 6 * dpr;
    let best = -1;
    let bestArea = Infinity;
    for (let k = 0; k < n; k += 1) {
      const b = letters[k].box;
      if (x < b.x0 - m || x > b.x1 + m || y < b.y0 - m || y > b.y1 + m) continue;
      const area = (b.x1 - b.x0) * (b.y1 - b.y0);
      // Overlapping boxes: the smaller one is the more specific hit.
      if (area < bestArea) {
        bestArea = area;
        best = k;
      }
    }
    return best;
  }

  function lift(k: number, nearX: number, count: number) {
    const candidates: number[] = [];
    for (let i = cells.start[k]; i < cells.start[k + 1]; i += 1) {
      if (gone[i] === PRESENT && cells.flags[i] & FLAG_TOP) candidates.push(i);
    }
    if (candidates.length === 0) return;
    if (Number.isFinite(nearX)) candidates.sort((a, b) => Math.abs(centreX(a) - nearX) - Math.abs(centreX(b) - nearX));
    const pick = candidates.slice(0, Math.max(count * 3, 10));
    const bias = variant === "snap" ? 0.25 : 0.5;
    for (let c = 0; c < count && pick.length; c += 1) {
      const i = pick.splice(Math.floor(rng() * pick.length), 1)[0];
      const hx = centreX(i);
      const hy = centreY(i);
      const rise = (12 + rng() * 26) * dpr;
      const dx = (rng() - bias) * 12 * dpr;
      const id = spawnPath(
        pool,
        { x0: hx, y0: hy, cx: hx + dx * 2, cy: hy - rise * 2, x1: hx, y1: hy, delay: c * 0.05, duration: 0.95 + rng() * 0.6, ease: EASE_IN_OUT, wobble: 2.2 * dpr },
        flakeSize() * 1.25,
        toneOf[i],
        0.12,
        0.12,
        rng,
        i
      );
      if (id < 0) return;
      clearCell(model, i);
      mark(i, LIFTED);
    }
  }

  const scene: Scene = {
    onCycleEnd: null,

    snap(now) {
      if (phase !== "idle" || variant !== "snap" || n < 2) return false;
      chosen = pickHalfByRow(letters.map((l) => l.box), rng);
      times = snapTimes(cells, letters.map((l) => l.box), chosen, rng, false);
      order = sortedByTime(times);
      setShare(order.length);
      cursor = 0;
      charCursor = 0;
      cycleStart = now;
      phase = "dissolve";
      for (let k = 0; k < n; k += 1) if (chosen[k]) state[k] = SNAPPING;
      loosen((k) => chosen[k] === 1);
      return true;
    },

    intro(now) {
      if (n < 2) return;
      const missing = pickHalfByRow(letters.map((l) => l.box), rng);
      const ks = Array.from({ length: n }, (_, k) => k).filter((k) => missing[k]);
      ks.sort((a, b) => letters[a].box.x0 - letters[b].box.x0);
      const right = model.width;
      // Past the flake budget, one flake carries a short run of neighbouring cells.
      const total = ks.reduce((sum, k) => sum + cells.start[k + 1] - cells.start[k], 0);
      const step = Math.max(1, Math.ceil((total / Math.max(1, o.flakeBudget)) * (o.cheap() ? 2 : 1)));
      const carry = Math.min(1.6, Math.sqrt(step));
      ks.forEach((k, j) => {
        emptyLetter(letters[k]);
        state[k] = ARRIVING;
        const begin = ks.length > 1 ? (j / (ks.length - 1)) * 1.15 : 0;
        const box = letters[k].box;
        const end = cells.start[k + 1];
        for (let i = cells.start[k]; i < end; i += 1) mark(i, INCOMING);
        incoming[k] = end - cells.start[k];
        for (let i = cells.start[k]; i < end; i += step) {
          groupEnd[i] = Math.min(end, i + step);
          const hx = centreX(i);
          const hy = centreY(i);
          // From the right, out of the dark, in a stream that arcs down into place.
          const x0 = Math.max(hx + 150 * dpr, right + (30 + rng() * 230) * dpr);
          const y0 = hy + (rng() - 0.65) * 110 * dpr;
          const local = (1 - (cells.x[i] - box.x0) / Math.max(1, box.x1 - box.x0)) * 0.22 + rng() * 0.12;
          const delay = begin + local;
          const duration = 0.62 + rng() * 0.32;
          const spec = {
            x0,
            y0,
            cx: (x0 + hx) / 2 + (rng() - 0.5) * 40 * dpr,
            cy: Math.min(y0, hy) - (15 + rng() * 60) * dpr,
            x1: hx,
            y1: hy,
            delay,
            duration,
            ease: EASE_OUT,
            wobble: 3 * dpr,
          };
          const id = spawnPath(pool, spec, flakeSize() * carry, toneOf[i], 0.9, 0, rng, i);
          if (id < 0) queue.push({ cell: i, at: now + (delay + duration) * 1000 });
        }
      });
      for (let k = 0; k < n; k += 1) {
        if (missing[k]) continue;
        state[k] = RETURNING;
        alpha[k] = 0;
        fadeAt[k] = now;
        fadeLen[k] = 380;
      }
    },

    liftAt(x, y, now) {
      const k = pickLetter(x, y);
      if (k < 0 || state[k] !== WHOLE || alpha[k] < 1) return false;
      if (now - liftedAt[k] < LIFT_COOLDOWN_MS) return false;
      liftedAt[k] = now;
      lift(k, x, 5 + Math.floor(rng() * 4));
      return true;
    },

    liftSomewhere(now) {
      const whole: number[] = [];
      for (let k = 0; k < n; k += 1) if (state[k] === WHOLE) whole.push(k);
      if (!whole.length) return;
      const k = whole[Math.floor(rng() * whole.length)];
      liftedAt[k] = now;
      lift(k, NaN, 3 + Math.floor(rng() * 2));
    },

    ring(now) {
      if (variant !== "return") return false;
      for (let k = 0; k < n; k += 1) {
        if (state[k] !== WHOLE) continue;
        glowAt[k] = now;
        glowLen[k] = FLASH_MS;
        glowFlash[k] = 1;
      }
      const cx = model.width / 2;
      const cy = model.height / 2;
      const edges: number[] = [];
      for (let i = 0; i < cells.count; i += 1) {
        if (gone[i] === PRESENT && cells.flags[i] & FLAG_EDGE && state[cells.letter[i]] === WHOLE) edges.push(i);
      }
      const want = Math.min(edges.length, Math.round(Math.min(420, edges.length * 0.4) * (o.cheap() ? 0.5 : 1)));
      for (let c = 0; c < want; c += 1) {
        const j = c + Math.floor(rng() * (edges.length - c));
        [edges[c], edges[j]] = [edges[j], edges[c]];
        const i = edges[c];
        const hx = centreX(i);
        const hy = centreY(i);
        const nx = (hx - cx) / Math.max(1, model.width / 2);
        const ny = (hy - cy) / Math.max(1, model.height / 2);
        const len = Math.max(0.15, Math.hypot(nx, ny));
        const reach = (34 + rng() * 80) * dpr * (0.65 + 0.35 * Math.min(1, len));
        const ux = nx / len;
        const uy = ny / len;
        const id = spawnPath(
          pool,
          {
            x0: hx,
            y0: hy,
            cx: hx + ux * reach * 2 + (rng() - 0.5) * 18 * dpr,
            cy: hy + uy * reach * 2 * 0.8 - 10 * dpr,
            x1: hx,
            y1: hy,
            delay: rng() * 0.05,
            duration: 1.05 + rng() * 0.4,
            ease: EASE_OUT,
            wobble: 2.5 * dpr,
          },
          flakeSize(),
          toneOf[i],
          0.35,
          0,
          rng,
          i
        );
        if (id < 0) break;
        clearCell(model, i);
        mark(i, LIFTED);
      }
      return true;
    },

    scrollTo(p, now) {
      if (variant !== "snap") return;
      if (p > scrollP && phase === "idle") setShare(cells.count * 0.6);
      scrollP = p;
      while (scrollCursor < scrollOrder.length && thresholds[scrollOrder[scrollCursor]] < p) {
        const i = scrollOrder[scrollCursor++];
        const k = cells.letter[i];
        if (gone[i] !== PRESENT || state[k] === GONE) continue;
        toAsh(i, 1.6);
        scrolled[k] = 1;
      }
      while (scrollCursor > 0 && thresholds[scrollOrder[scrollCursor - 1]] >= p) scrollCursor -= 1;
      // Scrolled back above a letter's first cell: its ash settles back in.
      for (let k = 0; k < n; k += 1) {
        if (!scrolled[k] || p >= letterMin[k] || state[k] === GONE || state[k] === SNAPPING) continue;
        scrolled[k] = 0;
        for (let i = cells.start[k]; i < cells.start[k + 1]; i += 1) {
          if (gone[i] === ASH) queue.push({ cell: i, at: now + rng() * 380 });
        }
      }
    },

    trail(delta, dt) {
      if (variant !== "return" || Math.abs(delta) < 0.5 || dt <= 0) return;
      const count = Math.min(10, Math.floor(Math.abs(delta) * 0.22 * (o.cheap() ? 0.5 : 1)));
      const speed = (delta / dt) * dpr * 0.85;
      for (let c = 0; c < count; c += 1) {
        const i = Math.floor(rng() * cells.count);
        if (gone[i] !== PRESENT || !(cells.flags[i] & FLAG_EDGE)) continue;
        // Left behind where the logo was: they hang in the air and fade.
        spawnFree(pool, centreX(i), centreY(i), (rng() - 0.5) * 24 * dpr, speed, flakeSize() * 0.8, toneOf[i], 0.7 + rng() * 0.6, 0.35, 1, rng);
      }
    },

    step(now, dt, canReturn) {
      if (phase === "dissolve") {
        const progress = (now - cycleStart) / DISSOLVE_MS;
        // The ash front: a letter greys a moment before it flakes, in two steps.
        while (charCursor < order.length && times[order[charCursor]] <= progress + CHAR_LEAD) {
          const i = order[charCursor++];
          if (gone[i] === PRESENT) charCell(model, i, charFill, rng() < 0.6 ? 0.5 + rng() * 0.6 : 0, Math.floor(rng() * 4));
        }
        while (cursor < order.length && times[order[cursor]] <= progress) {
          const i = order[cursor++];
          if (gone[i] === PRESENT) toAsh(i, 1);
        }
        if (cursor >= order.length) {
          phase = "away";
          awayUntil = now + AWAY_MS;
          for (let k = 0; k < n; k += 1) if (chosen[k]) state[k] = GONE;
        }
      } else if (phase === "away" && now >= awayUntil && canReturn) {
        phase = "return";
        let j = 0;
        for (let k = 0; k < n; k += 1) {
          if (!chosen[k]) continue;
          restoreLetter(letters[k]);
          for (let i = cells.start[k]; i < cells.start[k + 1]; i += 1) mark(i, PRESENT);
          state[k] = RETURNING;
          alpha[k] = 0;
          fadeAt[k] = now + j * 70;
          fadeLen[k] = RETURN_MS;
          j += 1;
        }
      }

      let returning = false;
      for (let k = 0; k < n; k += 1) {
        if (state[k] !== RETURNING) continue;
        const t = (now - fadeAt[k]) / fadeLen[k];
        alpha[k] = smooth(t);
        if (t >= 1) {
          alpha[k] = 1;
          state[k] = WHOLE;
        } else returning = true;
      }
      if (phase === "return" && !returning) {
        phase = "idle";
        scene.onCycleEnd?.();
      }

      if (queue.length) {
        const later: { cell: number; at: number }[] = [];
        for (const q of queue) {
          if (q.at > now) later.push(q);
          else if (gone[q.cell] === ASH) {
            // Scrolled down again before it settled: it stays ash.
            if (variant === "snap" && thresholds[q.cell] < scrollP) continue;
            restoreCell(model, q.cell);
            mark(q.cell, PRESENT);
          } else land(q.cell, now);
        }
        queue = later;
      }

      if (pool.count > 0) {
        stepFlakes(pool, windEnv(dt, now));
        for (let j = 0; j < pool.landedCount; j += 1) land(pool.landed[j], now);
      }
    },

    draw(ctx, ox, oy, now) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < n; k += 1) {
        const st = state[k];
        if (st === GONE || alpha[k] <= 0.003) continue;
        const b = letters[k].box;
        ctx.globalAlpha = alpha[k];
        ctx.drawImage(letters[k].work, ox + b.x0, oy + b.y0);
      }
      ctx.globalAlpha = 1;
      let lit = false;
      for (let k = 0; k < n; k += 1) {
        const g = glowAlpha(k, now);
        if (g <= 0.004) continue;
        const sprite = letterGlow(letters[k], WARM_RGB, 9 * dpr);
        if (!sprite) continue;
        if (!lit) {
          ctx.globalCompositeOperation = "lighter";
          lit = true;
        }
        const b = letters[k].box;
        ctx.globalAlpha = g;
        ctx.drawImage(sprite, ox + b.x0 - GLOW_PAD, oy + b.y0 - GLOW_PAD);
      }
      ctx.globalAlpha = 1;
      if (lit) ctx.globalCompositeOperation = "source-over";
      if (pool.count > 0) {
        ctx.setTransform(1, 0, 0, 1, ox, oy);
        drawFlakes(ctx, pool, fills, scratch);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    },

    busy() {
      if (pool.count > 0 || queue.length > 0 || phase === "dissolve" || phase === "return") return true;
      for (let k = 0; k < n; k += 1) if (state[k] === RETURNING || state[k] === ARRIVING || glowAt[k] >= 0) return true;
      return false;
    },

    needsCanvas() {
      if (goneCount > 0 || pool.count > 0 || queue.length > 0) return true;
      for (let k = 0; k < n; k += 1) if (state[k] !== WHOLE || alpha[k] < 1 || glowAt[k] >= 0) return true;
      return false;
    },

    wakeAt() {
      return phase === "away" ? awayUntil : -1;
    },

    cycling() {
      return phase !== "idle";
    },

    reset() {
      clearPool(pool);
      queue = [];
      phase = "idle";
      scrollCursor = 0;
      for (let k = 0; k < n; k += 1) {
        restoreLetter(letters[k]);
        state[k] = WHOLE;
        alpha[k] = 1;
        glowAt[k] = -1;
        incoming[k] = 0;
        scrolled[k] = 0;
      }
      gone.fill(PRESENT);
      goneCount = 0;
    },

    flakeCount() {
      return pool.count;
    },
  };
  return scene;
}
