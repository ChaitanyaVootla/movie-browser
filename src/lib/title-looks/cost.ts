import type { Atmosphere, Light, Texture } from "@/lib/title-fx/catalog";
import type { SkinId } from "@/lib/title-theme/skins";
import type { ResolvedLook } from "./types";

/**
 * What each effect costs, so an authored look can be held to a budget.
 *
 * MEASURED 2026-12-07 on https://beta.themoviebrowser.com with
 * scripts/measure-title-fx-cost.mjs: Edge on the real GPU (d3d11), CPU throttled
 * 4x, 1440x900 @2x, 3 runs per kind, the lab's own hero for each kind widened to
 * 1400px. Raw runs: .superpowers/sdd/2026-12-07-title-looks/task-5-cost.json.
 *
 * UNIT: percentage points of main-thread share at 4x throttle, over the same
 * hero with no effect (baseline 20.6% idle; that baseline is a full title hero
 * and is already above 15%, so the budget is stated as cost OVER baseline).
 * Each weight is the median of the "healthy" runs. About 28% of all runs on the
 * measuring PC ended up pinned at ~93% main thread / ~55ms frames whatever the
 * kind (the no-effect baseline was never pinned, 0 of 6). Those runs are
 * treated as environment stalls and left out, EXCEPT for kinds that stalled
 * every time (halftone, vignette: 3 of 3): they get a flat 25 until someone
 * proves them cheap. Weights from one healthy sample (dust, leaves, grain,
 * vhs, chromatic, sepia, glitch, police) are floored at 2-4 because that
 * sample is within noise of baseline. Skins were measured on their real pages
 * against a plain real page (their own auto effects ride along), so they are
 * approximate; christmas-lights pinned the page every run, 26 is a lower bound.
 *
 * DENSITY: the canvas particle kinds (every air kind except rain-glass) scale
 * with `density ?? 1`, since cost follows particle count. Light, film, water
 * and skins are flat (one CSS/canvas surface whatever the settings), and
 * `intensity` does not change cost.
 *
 * COST_CAP: 30. Reasoning: the worst single kind that measured healthy (sand,
 * +20) held scroll p95 at 13.8ms, under 20ms. Adding a second moving layer to it
 * (rain +11) already pushes past the point where a frame fits in 20ms on a
 * 4x-throttled core, so a look may spend about 30 points: one particle layer, a
 * light, a film and a skin (Interstellar: 4 + 2 + 3 + 14 = 23) fit; two heavy
 * air layers or sand + rain + police + vhs (20 + 11 + 4 + 3 = 38) do not.
 */
export const COST: Record<Atmosphere | Light | Texture | SkinId, number> = {
  // Air
  dust: 4,
  snow: 9,
  rain: 11,
  "rain-glass": 14,
  ash: 12,
  embers: 15,
  fireflies: 7,
  petals: 9,
  leaves: 5,
  bubbles: 9,
  sand: 20,
  spores: 7,
  stars: 4,
  confetti: 5,
  lanterns: 5,
  orbs: 5,
  smoke: 5,
  fog: 6,
  // Light
  "god-rays": 2,
  "lens-flare": 2,
  projector: 3,
  neon: 5,
  police: 4,
  lightning: 3,
  candle: 3,
  caustics: 6,
  aurora: 3,
  sunset: 2,
  searchlight: 7,
  spotlight: 6,
  // Film
  grain: 3,
  vhs: 3,
  crt: 2,
  halftone: 25,
  glitch: 3,
  paper: 2,
  vignette: 25,
  chromatic: 3,
  sepia: 3,
  // Skins
  "black-hole": 14,
  "christmas-lights": 26,
  dune: 4,
};

export const COST_CAP = 30;

/** Air kinds whose cost follows the particle count. */
const FLAT_AIR: ReadonlySet<Atmosphere> = new Set<Atmosphere>(["rain-glass"]);

export function lookCost(look: ResolvedLook): number {
  let total = 0;
  const air = [look.combo.atmosphere, look.combo.atmosphere2] as const;
  air.forEach((kind, i) => {
    if (!kind) return;
    const density = FLAT_AIR.has(kind) ? 1 : (look.settings.air?.[i]?.density ?? 1);
    total += COST[kind] * density;
  });
  if (look.combo.light) total += COST[look.combo.light];
  if (look.combo.texture) total += COST[look.combo.texture];
  if (look.skin) total += COST[look.skin.id];
  return total;
}
