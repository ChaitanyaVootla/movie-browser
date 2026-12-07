"use client";

import dynamic from "next/dynamic";
import type { Atmosphere, AtmosphereZone } from "@/lib/title-fx/catalog";

// The engine loads after the page, only where a title has an atmosphere,
// so it never sits in any route's entry JS (performance.md item 15).
const AtmosphereCanvas = dynamic(() => import("./atmosphere-canvas"), { ssr: false });

export function LazyAtmosphere({ kind, zone = "full" }: { kind: Atmosphere; zone?: AtmosphereZone }) {
  return <AtmosphereCanvas kind={kind} zone={zone} />;
}
