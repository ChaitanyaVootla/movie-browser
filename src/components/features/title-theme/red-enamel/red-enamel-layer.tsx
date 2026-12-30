"use client";

import { SurfaceLayer } from "../kit/surface";
import { RED_ENAMEL } from "./red-enamel";

/** INVINCIBLE: a clean yellow comic title that gets a fat red splash with every go, until it is wiped. */
export default function RedEnamelLayer() {
  return <SurfaceLayer spec={RED_ENAMEL} />;
}
