/** The light kinds and how each renders (resolution, blend, frame cap, pull-back). */

import type { Light } from "../catalog";
import { aurora, godRays, lensFlare, sunset } from "./kinds-sky";
import { lightning } from "./kinds-storm";
import { candle, neon, police, projector, searchlight, spotlight } from "./kinds-stage";
import type { Scene } from "./scene";
import type { KindDef } from "./types";

export type LightKind = Exclude<Light, "caustics">;

/** Where `scale` grows or shrinks a light from: the picture's centre by default. */
const artCentre = (s: Scene): [number, number] => [s.art.x + s.art.w / 2, s.art.y + s.art.h / 2];

export const KINDS: Record<LightKind, KindDef> = {
  "god-rays": { scale: 0.5, blend: "screen", fps: 24, guard: 0, create: godRays, stillAt: 3, anchor: (s) => [s.art.x + s.art.w * 0.6, 0] },
  "lens-flare": { scale: 0.5, blend: "screen", fps: 24, guard: 0.2, create: lensFlare, stillAt: 4.5 },
  projector: { scale: 0.6, blend: "normal", fps: 24, guard: 0, create: projector, stillAt: 1 },
  neon: { scale: 0.45, blend: "screen", fps: 30, guard: 0.15, create: neon, stillAt: 1 },
  police: { scale: 0.45, blend: "screen", fps: 30, guard: 0.2, create: police, stillAt: 0.05, anchor: (s) => [s.art.x + s.art.w / 2, s.mobile ? s.art.h : s.h] },
  lightning: { scale: 0.6, blend: "normal", fps: 30, guard: 0, create: lightning, stillAt: 0 },
  candle: { scale: 0.4, blend: "screen", fps: 24, guard: 0, create: candle, stillAt: 1, anchor: (s) => [s.art.x + s.art.w / 2, s.mobile ? s.art.h : s.h] },
  // Drawn on the STAGE layer (behind the title), see title-fx-stage.tsx. Normal
  // blend on purpose: over the dark sky it looks the same as screen, and it
  // spares the compositor a blend pass (with its GPU pipeline) behind the text.
  aurora: { scale: 0.5, blend: "normal", fps: 20, guard: 0, create: aurora, stillAt: 20, anchor: (s) => (s.mobile ? [s.w / 2, s.art.h] : [s.w * 0.3, 0]) },
  sunset: { scale: 0.4, blend: "screen", fps: 12, guard: 0.3, create: sunset, stillAt: 1 },
  searchlight: { scale: 0.5, blend: "screen", fps: 24, guard: 0, create: searchlight, stillAt: 4, anchor: (s) => [s.art.x + s.art.w / 2, s.mobile ? s.art.h : s.h] },
  spotlight: { scale: 0.5, blend: "normal", fps: 20, guard: 0, create: spotlight, stillAt: 2 },
};

export function anchorOf(kind: LightKind, s: Scene): [number, number] {
  return (KINDS[kind].anchor ?? artCentre)(s);
}
