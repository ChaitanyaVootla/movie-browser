/**
 * Authored layer settings (a title's "look") mapped onto the light engine.
 *
 * `undefined` settings are today's tuning exactly. Ranges follow the look
 * schema: intensity 0-1.5 (1 = today, 0 = nothing drawn), speed 0.25-2 (a
 * time scale, so nothing divides by it), scale 0.5-2 (the whole light grows
 * or shrinks around its anchor), colour (a tint), seed (the same strikes,
 * specks and motes on every visit).
 */

import type { LayerSettings } from "@/lib/title-looks/types";
import { anchorOf, KINDS, type LightKind } from "./kinds";
import type { LightColors, Scene } from "./scene";
import type { Renderer } from "./types";
import { rgba, withRandom, type Rgb3 } from "./util";

export interface LightTuning {
  intensity: number;
  speed: number;
  scale: number;
  tint: Rgb3 | null;
  seed: number | null;
}

const clamp = (v: number | undefined, lo: number, hi: number, dflt: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;

const FIXED_TINTS: Record<"white" | "warm" | "cool", Rgb3> = {
  white: [255, 255, 255],
  warm: [255, 190, 120],
  cool: [170, 200, 255],
};

export function lightTuning(s: LayerSettings | undefined, colors?: LightColors): LightTuning {
  let tint: Rgb3 | null = null;
  const c = s?.color;
  if (c === "accent") tint = colors ? colors.accent : null;
  else if (c === "secondary") tint = colors ? colors.secondary : null;
  else if (c) tint = FIXED_TINTS[c];
  return {
    intensity: clamp(s?.intensity, 0, 1.5, 1),
    speed: clamp(s?.speed, 0.25, 2, 1),
    scale: clamp(s?.scale, 0.5, 2, 1),
    tint,
    seed: typeof s?.seed === "number" && Number.isFinite(s.seed) ? Math.trunc(s.seed) : null,
  };
}

/** Take light back over the title block: left side on desktop, below the photo on mobile. */
function applyGuard(g: CanvasRenderingContext2D, s: Scene, amount: number) {
  if (amount <= 0) return;
  g.save();
  g.globalCompositeOperation = "destination-out";
  const grad = s.mobile ? g.createLinearGradient(0, s.art.h * 0.85, 0, s.art.h * 1.12) : g.createLinearGradient(s.w * 0.5, 0, s.w * 0.34, 0);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, `rgba(0,0,0,${amount})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s.w, s.h);
  g.restore();
}

/**
 * Clear the canvas and draw one frame of a light with its tuning. Intensity 0
 * clears and draws nothing at all.
 */
export function drawLightFrame(
  g: CanvasRenderingContext2D,
  kind: LightKind,
  render: Renderer,
  scene: Scene,
  t: number,
  dt: number,
  tuning: LightTuning,
  rng: (() => number) | null = null,
) {
  const def = KINDS[kind];
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, scene.w, scene.h);
  if (tuning.intensity <= 0) return;
  scene.tint = tuning.tint;

  g.save();
  if (tuning.scale !== 1) {
    const [ax, ay] = anchorOf(kind, scene);
    g.translate(ax, ay);
    g.scale(tuning.scale, tuning.scale);
    g.translate(-ax, -ay);
  }
  withRandom(rng, () => render(g, scene, t, dt));
  g.restore();
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";

  // Additive lights take the authored colour by recolouring what they drew
  // (alpha kept). Normal-blend lights read `scene.tint` for their light parts,
  // so their shadows stay neutral.
  if (tuning.tint && def.blend === "screen") {
    g.save();
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = 0.7;
    g.fillStyle = rgba(tuning.tint, 1);
    g.fillRect(0, 0, scene.w, scene.h);
    g.restore();
  }
  if (tuning.intensity < 1) {
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = `rgba(0,0,0,${1 - tuning.intensity})`;
    g.fillRect(0, 0, scene.w, scene.h);
    g.restore();
  } else if (tuning.intensity > 1 && g.canvas) {
    // Stronger than today: lay the frame over itself once more, partly.
    g.save();
    g.globalAlpha = Math.min(1, tuning.intensity - 1);
    g.drawImage(g.canvas, 0, 0);
    g.restore();
  }
  applyGuard(g, scene, def.guard);
}
