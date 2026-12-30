"use client";

import { SurfaceLayer } from "../kit/surface";
import { LAVA_RIVER } from "./lava-river";

/** Star Wars: Episode III - Revenge of the Sith: a slow river of lava under the title. */
export default function LavaRiverLayer() {
  return <SurfaceLayer spec={LAVA_RIVER} />;
}
