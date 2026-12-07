"use client";

/**
 * Water effects: "caustics" (light layer) and "rain-glass" (air layer).
 * Both are WebGL2 and load here with next/dynamic (ssr: false), so their
 * engines (src/lib/title-fx/water) never sit in a route's entry JS.
 * `settings` (a look's layer settings) is optional; undefined = today's tuning,
 * intensity 0 = nothing mounted.
 */

import dynamic from "next/dynamic";
import { waterActive } from "@/lib/title-fx/water/settings";
import type { LayerSettings } from "@/lib/title-looks/types";

const CausticsCanvas = dynamic(() => import("./caustics-canvas"), { ssr: false });
const RainGlassCanvas = dynamic(() => import("./rain-glass-canvas"), { ssr: false });

/**
 * The hero seen from under moving water: the picture refracts, soft shafts
 * of light slant down from the surface. `backdropSrc` (optional, CORS-enabled)
 * is the picture; without it the hero's own backdrop <img> URL is tried.
 */
export function LazyCaustics({ backdropSrc, settings }: { backdropSrc?: string | null; settings?: LayerSettings } = {}) {
  if (!waterActive(settings)) return null;
  return <CausticsCanvas backdropSrc={backdropSrc ?? null} settings={settings} />;
}

/** `backdropSrc`: a CORS-enabled URL of the hero backdrop (image.tmdb.org), for refraction. */
export function LazyRainGlass({ backdropSrc, settings }: { backdropSrc?: string | null; settings?: LayerSettings }) {
  if (!backdropSrc || !waterActive(settings)) return null;
  return <RainGlassCanvas src={backdropSrc} settings={settings} />;
}
