"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { HEAD, PLASTIC_WRAP } from "./plastic-wrap";

/** Dexter: clear foil from his face over the whole dark side, stretched over the title. */
export default function PlasticWrapLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on narrow screens he steps aside for the title.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, PLASTIC_WRAP.picture, HEAD, 70) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={PLASTIC_WRAP} />
    </>
  );
}
