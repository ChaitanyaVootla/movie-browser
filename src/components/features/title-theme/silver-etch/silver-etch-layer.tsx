"use client";

import { SurfaceLayer } from "../kit/surface";
import { SILVER_ETCH } from "./silver-etch";

/** The Witcher: the etched wall behind him goes on as tarnished, hammered silver. */
export default function SilverEtchLayer() {
  return <SurfaceLayer spec={SILVER_ETCH} />;
}
