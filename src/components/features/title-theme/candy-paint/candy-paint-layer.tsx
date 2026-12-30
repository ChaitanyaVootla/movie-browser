"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { stepAside } from "../wet-oil/step-aside";
import { CANDY_PAINT, HIM } from "./candy-paint";

/** Cars: dust of the desert on a candy red fender, the title its chrome script. */
export default function CandyPaintLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on tablets he drives a little to the right, so the fender has room.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, CANDY_PAINT.picture, () => HIM, section.clientWidth < 1000 ? -120 : 50) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={CANDY_PAINT} />
    </>
  );
}
