"use client";

import { SurfaceLayer } from "../kit/surface";
import { YELLOW_JELLY } from "./yellow-jelly";

/** Despicable Me: the title as big clear yellow jelly in the moonlight. It wobbles, and falls to pieces, and comes back. */
export default function YellowJellyLayer() {
  return <SurfaceLayer spec={YELLOW_JELLY} />;
}
