/**
 * The sand drift along the floor under the worm's patch (its grains, and the
 * floor they lie on), and the sand tones the skin draws with (the Dune guide's
 * bone and sand).
 */

import { homesFromMask, rasterise } from "@/components/features/universe/guide/sand-shapes";
import { createFloor, type Floor } from "./floor";
import { EMPTY_SET, grainSet, type GrainSet } from "./grains";
import type { WormRegion } from "./hero-layout";

export const DRIFT_CAP = 2600;
/** One drift grain per this many px of drift. */
const DRIFT_GRAIN_AREA = 2.45 * 2.45;

export const BONE: readonly [number, number, number] = [241, 233, 218];
export const SAND: readonly [number, number, number] = [227, 192, 141];

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function mixRgb(a: readonly number[], b: readonly number[], t: number): string {
  const c = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `${c(0)}, ${c(1)}, ${c(2)}`;
}

/** Where the worm's path meets the sand, as a share of its patch height (sand-worm.ts: 0.9). */
export const SAND_LINE = 0.9;

/**
 * The drift, brightest along its crest and fading into the dark at its ends and
 * its foot. The stage's two sand tones, quieter: it is scenery.
 */
export const DRIFT_FILLS = [
  `rgba(${mixRgb(BONE, SAND, 0.35)}, 0.55)`,
  `rgba(${mixRgb(BONE, SAND, 0.6)}, 0.38)`,
  `rgba(${mixRgb(BONE, SAND, 0.85)}, 0.24)`,
  `rgba(${mixRgb(BONE, SAND, 1)}, 0.13)`,
  `rgba(${mixRgb(BONE, SAND, 1)}, 0.06)`,
] as const;

/** The drift's crest above the sand line at `x` (patch space), 0 outside every span. */
function crestAt(x: number, width: number, height: number, spans: WormRegion["drifts"]) {
  for (const [from, to] of spans) {
    const x0 = from * width;
    const span = (to - from) * width;
    if (span < 8 || x < x0 || x > x0 + span) continue;
    // Full for most of its length: the worm breaks out near its ends.
    const envelope = Math.pow(Math.sin((Math.PI * (x - x0)) / span), 0.32);
    const crest = height * 0.07 * envelope * (0.7 + 0.3 * Math.sin(x * 0.021 + from * 9));
    return { envelope, crest };
  }
  return { envelope: 0, crest: 0 };
}

/** Sand drifts along the bottom of the worm's patch, one per span: a low dune on the floor. */
export function paintDrifts(spans: WormRegion["drifts"]) {
  return (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const line = height * SAND_LINE;
    for (const [from, to] of spans) {
      const x0 = from * width;
      const x1 = to * width;
      if (x1 - x0 < 8) continue;
      ctx.beginPath();
      ctx.moveTo(x0, height);
      for (let x = x0; x <= x1; x += 3) {
        ctx.lineTo(x, line - crestAt(Math.min(x, x1 - 0.01), width, height, spans).crest);
      }
      ctx.lineTo(x1, height);
      ctx.closePath();
      ctx.fill();
    }
  };
}

/**
 * Which of `DRIFT_FILLS` a drift grain gets: bright on the crest, fading at the
 * drift's ends and down toward its foot, with a little noise.
 */
export function driftFill(
  x: number,
  y: number,
  width: number,
  height: number,
  spans: WormRegion["drifts"]
): number {
  const { envelope, crest } = crestAt(x, width, height, spans);
  const top = height * SAND_LINE - crest;
  const depth = clamp01((y - top) / Math.max(1, height - top));
  const weight = Math.sqrt(envelope) * (1 - 0.65 * depth) * (0.75 + Math.random() * 0.5);
  return Math.min(
    DRIFT_FILLS.length - 1,
    Math.max(0, Math.floor((1 - weight) * DRIFT_FILLS.length))
  );
}

export interface DriftScene {
  drift: GrainSet;
  floor: Floor | null;
}

/**
 * The drift's grains and the floor under them, for the worm's patch: sand
 * along the whole floor (`region.floor`, a little wider than the patch).
 * Without drift spans (phones) there is neither.
 */
export function buildDrift(region: WormRegion): DriftScene {
  const { height, drifts } = region;
  const left = region.floor.left;
  const width = region.floor.width;
  const mask = drifts.length > 0 ? rasterise(paintDrifts(drifts), width, height, "sans-serif") : null;
  const count = mask ? Math.min(DRIFT_CAP, Math.round(mask.area / DRIFT_GRAIN_AREA)) : 0;
  if (!mask || count === 0) return { drift: EMPTY_SET, floor: null };

  const line = region.top + height * SAND_LINE;
  const bottom = region.top + height;
  const floor = createFloor(
    left,
    width,
    (x) => line - crestAt(Math.min(Math.max(x - left, 0), width - 0.01), width, height, drifts).crest,
    -height * 0.03,
    height * 0.05
  );
  const homes = homesFromMask(mask, count, left, region.top);
  const groupOf = new Uint8Array(count);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    seeds[i] = Math.random();
    groupOf[i] = driftFill(homes.x[i] - left, homes.y[i] - region.top, width, height, drifts);
  }
  const drift = grainSet(homes.x, homes.y, seeds, groupOf, DRIFT_FILLS);
  const ride = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    // Rounded homes, so the resting layer and the live grains land on the same pixels.
    drift.homeX[i] = Math.round(drift.homeX[i]);
    drift.homeY[i] = Math.round(drift.homeY[i]);
    // The surface moves with the floor; sand at the foot of the drift barely does.
    const col = Math.min(floor.cols - 1, Math.max(0, Math.floor((drift.homeX[i] - left) / floor.bin)));
    const top = floor.base[col];
    ride[i] = 1 - 0.7 * clamp01((drift.homeY[i] - top) / Math.max(1, bottom - top));
  }
  drift.posX.set(drift.homeX);
  drift.posY.set(drift.homeY);
  drift.ride = ride;
  return { drift, floor };
}
