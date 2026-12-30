"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { beside, GAP, WET_OIL } from "./oil";
import { stepAside } from "./step-aside";

/** Arcane: the painted picture goes on as thick wet oil paint, and blue sparks run in its ridges. */
export default function WetOilLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, WET_OIL.picture, beside, GAP) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={WET_OIL} />
    </>
  );
}
