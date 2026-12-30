"use client";

import { SurfaceLayer } from "../kit/surface";
import { MAGNIFIER } from "./magnifier";

/** Sherlock: a heavy magnifying glass on the old wallpaper; what it shows nobody sees without it. */
export default function MagnifierLayer() {
  return <SurfaceLayer spec={MAGNIFIER} />;
}
