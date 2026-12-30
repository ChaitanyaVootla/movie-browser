"use client";

import { SurfaceLayer } from "../kit/surface";
import { GLOW_TIDE } from "./glow-tide";

/** The Way of Water: the sea that shines when it is touched. */
export default function GlowTideLayer() {
  return <SurfaceLayer spec={GLOW_TIDE} />;
}
