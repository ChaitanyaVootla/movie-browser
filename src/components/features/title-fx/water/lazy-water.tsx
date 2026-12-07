"use client";

/**
 * Water effects: "caustics" (light layer) and "rain-glass" (air layer).
 * Both are WebGL2 and load here with next/dynamic (ssr: false), so their
 * engines (src/lib/title-fx/water) never sit in a route's entry JS.
 */

import dynamic from "next/dynamic";
import type { LayerSettings } from "@/lib/title-looks/types";

const CausticsCanvas = dynamic(() => import("./caustics-canvas"), { ssr: false });
const RainGlassCanvas = dynamic(() => import("./rain-glass-canvas"), { ssr: false });

/**
 * Light refracted through moving water, dancing over the upper hero.
 * `backdropSrc` (optional, CORS-enabled) lets the light follow the picture's
 * brightness; without it the hero's own backdrop <img> URL is tried.
 */
// `settings` is accepted on both; the water engines honour it in Task 4.
export function LazyCaustics({ backdropSrc }: { backdropSrc?: string | null; settings?: LayerSettings } = {}) {
  return <CausticsCanvas backdropSrc={backdropSrc ?? null} />;
}

/** `backdropSrc`: a CORS-enabled URL of the hero backdrop (image.tmdb.org), for refraction. */
export function LazyRainGlass({ backdropSrc }: { backdropSrc?: string | null; settings?: LayerSettings }) {
  if (!backdropSrc) return null;
  return <RainGlassCanvas src={backdropSrc} />;
}
