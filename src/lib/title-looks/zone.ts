import { ATMOSPHERE_ZONE, type Atmosphere, type AtmosphereZone } from "@/lib/title-fx/catalog";
import type { LayerSettings } from "./types";

/** An air layer's zone: the spec's `zone` wins over the catalog default. Air has no "picture" zone, so it reads as "full". */
export function layerZone(kind: Atmosphere, settings: LayerSettings | undefined): AtmosphereZone {
  if (!settings?.zone) return ATMOSPHERE_ZONE[kind];
  return settings.zone === "stage" ? "stage" : "full";
}
