import type { Atmosphere, Light, Texture } from "@/lib/title-fx/catalog";
import type { SkinId } from "@/lib/title-theme/skins";
import type { ResolvedLook } from "./types";

/**
 * What each effect costs, so an authored look can be held to a budget.
 *
 * MEASURED 2026-12-07 (re-checked in 5b, same day) on https://beta.themoviebrowser.com
 * with scripts/measure-title-fx-cost.mjs: Edge on the real GPU (d3d11), CPU
 * throttled 4x, 1440x900 @2x, 3-7 runs per kind, the lab's own hero for each kind
 * widened to 1400px. Raw runs: .superpowers/sdd/2026-12-07-title-looks/task-5-cost.json
 * and task-5b-*.json.
 *
 * UNIT: percentage points of main-thread share at 4x throttle over the same hero
 * with no effect (healthy baseline ~19% idle; that baseline is a full title hero
 * and is already above 15%, so the budget is stated as cost OVER baseline).
 * STATISTIC: the MEDIAN everywhere (kinds over their healthy runs; skins as the
 * median of the skin page minus the median of a plain real page).
 *
 * PINNED RUNS ARE THE ENVIRONMENT, NOT THE EFFECT. On the measuring PC a run
 * often ends up pinned at ~80-93% main thread / ~50-60ms frames whatever it is
 * showing. 5b re-measured vignette, halftone and grain (5 runs each) and the
 * no-effect baseline right after every pinned run: the baseline pinned too (11 of
 * 34 baseline runs; 2 of 4 right after a pinned texture run), at the same rate as
 * the textures. So pinned runs are left out, and halftone/vignette (which had
 * looked 3/3 pinned in the first pass) cost what their healthy runs say: ~0-4.
 * Weights backed by one healthy sample (dust, leaves) sit at the floor of 4 for air
 * and 2-3 for light/film, because one sample is within noise of baseline.
 * Skins were measured on their real pages against a plain real page (their own
 * auto effects ride along); christmas-lights pinned every run, so 29 is a
 * lower bound.
 *
 * COMBINED LOOKS (5b, 7 runs): sand + rain together measured +26 over baseline
 * (sum of weights 31, so weights slightly overestimate) with scroll p95 13.9ms.
 * Interstellar as resolved (dust, god-rays, grain, black-hole) measured +16 over
 * a plain real page (weights say 26) and its scroll p95 equalled the plain page's
 * (27.8ms both): the effects added nothing to p95 and a real page at 4x is above
 * 20ms by itself, so p95 is budgeted as "no worse than the plain page".
 *
 * DENSITY: the canvas particle kinds (every air kind except rain-glass) scale
 * with `density ?? 1`, since cost follows particle count. Light, film, water
 * and skins are flat, and `intensity` does not change cost.
 *
 * COST_CAP: 30 (unchanged after 5b). A healthy single sand layer (+20) holds
 * p95 13.8ms and sand + rain (+26 measured) holds 13.9ms, both under 20ms, so
 * about 30 is safe; sand + rain + police + vhs weighs 38 and is over.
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
  leaves: 4,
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
  halftone: 4,
  glitch: 3,
  paper: 2,
  vignette: 2,
  chromatic: 3,
  sepia: 3,
  // Skins
  "black-hole": 17,
  // Dec 10: blink is opacity-only on composited layers (was filter + box-shadow
  // repaints = 29). Provisional until re-measured on the beta.
  "christmas-lights": 10,
  // v2 (Dec 9): worm throws sand; ~0 at rest, bursty during a pass (~1.7x v1 work per pass).
  dune: 6,
  // Props (Dec 9 2026): each agent timed its own frame work at 4x on the dev build.
  // Prop work timed at 4x (~4-6.5% main thread on the dev build); re-check on the beta.
  // v5 (Dec 10): three sprites, smooth pulse, perch on the logo and glow; ~5% own work at 4x (dev build).
  "eywa-wisps": 6,
  // Measured as the prop's own frame work at 4x (~1.3 ms/frame) plus raster margin.
  "golden-snitch": 6,
  // v3 (Dec 9): wind fronts, floor dust + constant drift on a half-rate canvas; ~6.5% at 4x averaged.
  tumbleweed: 10,
  // Placeholder until the prop is measured.
  "code-rain": 8,
  // Drawn once, moved with CSS transforms: ~0.9% main thread at 4x on the dev build.
  feather: 4,
  // ~1.15% main thread at 4x (30 fps idle) on the dev build; re-measure on the beta.
  "one-ring": 5,
  // ~0.2-0.3% at 4x boiling, ~2% while a doodle draws (dev build).
  doodles: 4,
  // ~2.3-4.3% at 4x (30 fps scanning, 60 while interacting) on the dev build.
  hud: 6,
  // v2: three cards + a trick before each burn; ~1.6-2% at 4x with all three falling (dev build).
  "joker-card": 8,
  // 0 JS at rest (compositor animations), ~2-3 ms/frame at 4x while winding (dev build).
  mixtape: 5,
  // ~1.2-1.4% at 4x idle (25 fps), 30 fps while scrolling, DPR capped 1.5 (dev build).
  tesseract: 6,
  // Dec 10 unique props: provisional until measured.
  "memory-orbs": 5,
  // v2 (Dec 10): ray-marched 3D; ~1% idle, ~3.5% active at 4x + unmeasured GPU work.
  mjolnir: 7,
  web: 6,
  "sling-ring": 7,
  wheat: 8,
  // Dec 11 batch (Fable builds): provisional until measured.
  // cowboy-hat: 0 frames hanging still, ~0.4% own work at 4x while it swings and flies (dev build): one transform per frame, painted once.
  "cowboy-hat": 4,
  // shield: 0 frames at rest, ~3.8% own work at 4x while it spins and rings down (one ~210px canvas redrawn per frame, dev build).
  shield: 5,
  // idol: 0 frames at rest, ~2.2% own work at 4x through a lift with its dust (dev build); +1 for the dust canvas and five moved layers.
  idol: 5,
  // marbles: 0 frames at rest, ~2% own work at 4x while marbles drop and are stirred (dirty-rect redraw, dev build).
  marbles: 4,
  // alien-egg: 0% asleep, ~2.1-2.9% own work at 4x while the lips move (one ~280px canvas recomposed from a sprite, dev build); its mist is painted once.
  "alien-egg": 5,
  // hawkmoth: 0% asleep, ~2.0% own work at 4x with a flight and the wings working (one ~230px canvas recomposed from sprites, dev build).
  hawkmoth: 5,
  // rose: ~1.4% own work at 4x with a petal falling and the reflections sliding (dev build); +1 for four stacked canvases and the breathing glow.
  rose: 5,
  // bats: 0% asleep, ~1.3% own work at 4x with a startle and the whole colony out and back (atlas blits, dev build); +1 for the hero-sized air canvas.
  bats: 5,
  // Dec 10 batch (Fable builds): provisional until measured.
  // amber: ~0.6% own work at 4x (dev build), painted once; +1 for the masked window it moves.
  amber: 5,
  // briefcase: ~0.35% own work at 4x (dev build), asleep while shut; +1 for two blended layers while open.
  briefcase: 5,
  // dalgona: 0% asleep, ~1.6% own work at 4x while the needle scores (dev build); one small canvas recomposed on change + two moved layers.
  dalgona: 4,
  // paint-can: ~0.67% own work at 4x (dev build): a pendulum step and two transforms.
  "paint-can": 4,
  // raven: ~0.1% at rest (a glance every few seconds), ~3.9% own work at 4x in flight (one ~250px canvas redrawn per frame, dev build).
  raven: 5,
  // seedling: ~0.6% own work at 4x over a breeze cycle, ~1.6% while it follows the light (dev build); the boot is painted once.
  seedling: 4,
  balloons: 7,
  saber: 4,
  "time-turner": 7,
  "soot-sprites": 6,
  flux: 5,
  compass: 4,
  diary: 5,
  frost: 6,
  "goblet-fire": 6,
  // Bursty: ~0 at rest, ~15 in the worst 5 s snap window at 4x, ~2-3 averaged (dev build).
  "snap-dust": 10,
  // Own frame work 0.18-0.33 ms at 4x on the dev build; re-measure on the beta.
  totem: 5,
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
