"use client";

import { SurfaceLayer } from "../kit/surface";
import { FERROFLUID } from "./ferrofluid";

/** Venom: black magnet oil that stands up in spikes round the title. */
export default function FerrofluidLayer() {
  return <SurfaceLayer spec={FERROFLUID} />;
}
