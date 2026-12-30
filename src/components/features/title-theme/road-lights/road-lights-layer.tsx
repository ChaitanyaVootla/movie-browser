"use client";

import { SurfaceLayer } from "../kit/surface";
import { ROAD_LIGHTS } from "./road-lights";

/** Supernatural: the photo's own headlights cut through the mist of a night road; the hand steers them, and something stands there. */
export default function RoadLightsLayer() {
  return <SurfaceLayer spec={ROAD_LIGHTS} />;
}
