"use client";

import { SurfaceLayer } from "../kit/surface";
import { GUILLOCHE } from "./guilloche";

/** Catch Me If You Can: fine engraved lines under the title that swing under the hand. */
export default function GuillocheLayer() {
  return <SurfaceLayer spec={GUILLOCHE} />;
}
