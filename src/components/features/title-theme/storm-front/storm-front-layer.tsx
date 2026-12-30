"use client";

import { SurfaceLayer } from "../kit/surface";
import { STORM_FRONT } from "./storm";

export default function StormFrontLayer() {
  return <SurfaceLayer spec={STORM_FRONT} />;
}
