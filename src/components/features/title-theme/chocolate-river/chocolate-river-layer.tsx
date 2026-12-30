"use client";

import { SurfaceLayer } from "../kit/surface";
import { CHOCOLATE_RIVER } from "./chocolate-river";

/** Charlie and the Chocolate Factory: the picture's own river of melted chocolate, falling behind the title and coming towards us. */
export default function ChocolateRiverLayer() {
  return <SurfaceLayer spec={CHOCOLATE_RIVER} />;
}
