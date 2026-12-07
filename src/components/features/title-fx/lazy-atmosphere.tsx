"use client";

import dynamic from "next/dynamic";
import type { Atmosphere, AtmosphereZone } from "@/lib/title-fx/catalog";
import type { LayerSettings } from "@/lib/title-looks/types";

// The engine loads after the page, only where a title has an atmosphere,
// so it never sits in any route's entry JS (performance.md item 15).
const AtmosphereCanvas = dynamic(() => import("./atmosphere-canvas"), { ssr: false });

export function LazyAtmosphere({ kind, zone = "full", settings }: { kind: Atmosphere; zone?: AtmosphereZone; settings?: LayerSettings }) {
  return <AtmosphereCanvas kind={kind} zone={zone} settings={settings} />;
}
