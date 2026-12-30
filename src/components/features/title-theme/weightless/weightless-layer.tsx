"use client";

import { SurfaceLayer } from "../kit/surface";
import { WEIGHTLESS } from "./weightless";

/** Gravity: the still's Earth goes on into the night, and before it the letters float with a few pieces of wreckage. */
export default function WeightlessLayer() {
  return <SurfaceLayer spec={WEIGHTLESS} />;
}
