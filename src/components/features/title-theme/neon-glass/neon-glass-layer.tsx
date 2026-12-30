"use client";

import { SurfaceLayer } from "../kit/surface";
import { NEON_GLASS } from "./neon-glass";

/** Skyfall: the light lines behind the kneeling silhouette run on through dark panes of glass, one behind the other; the title is where the glass is clear. */
export default function NeonGlassLayer() {
  return <SurfaceLayer spec={NEON_GLASS} />;
}
