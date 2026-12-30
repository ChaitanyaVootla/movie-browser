"use client";

import { SurfaceLayer } from "../kit/surface";
import { LAKE_ICE } from "./lake-ice";

/** Eternal Sunshine of the Spotless Mind: the ice they lie on goes on, clear and deep, with the title frozen into it. */
export default function LakeIceLayer() {
  return <SurfaceLayer spec={LAKE_ICE} />;
}
