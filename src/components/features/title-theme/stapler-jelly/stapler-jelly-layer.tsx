"use client";

import { SurfaceLayer } from "../kit/surface";
import { STAPLER_JELLY } from "./stapler-jelly";

/** The Office: somebody has put his stapler in jelly again. It stands on the next desk. */
export default function StaplerJellyLayer() {
  return <SurfaceLayer spec={STAPLER_JELLY} />;
}
