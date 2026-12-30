"use client";

import { useEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface/surface-layer";
import type { SkinParams } from "../skin-params";
import { watchHold } from "./hold";
import { POWER_AURA } from "./power-aura";

/** Dragon Ball Super: the fire he burns with in the still burns round the title too. Hold and it charges, let go and it bursts out. */
export default function PowerAuraLayer(_props: { params?: SkinParams }) {
  const home = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const section = home.current?.closest("section");
    if (!home.current || !section) return undefined;
    const ends = [watchHold(home.current), stepAside(section, POWER_AURA.picture, 0.2, -80)];
    return () => ends.forEach((end) => end());
  }, []);
  return (
    <div ref={home} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <SurfaceLayer spec={POWER_AURA} />
    </div>
  );
}
