"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { BOY, CAVE_DRIP } from "./cave";
import { watchPointer } from "./pointer";
import { stepAside } from "./step-aside";

/** Dark: a cave before the picture's own, in which drops rise out of the pool and rings run together. */
export default function CaveDripLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return undefined;
    const ends = [stepAside(section, CAVE_DRIP.picture, BOY, 190), watchPointer(section)];
    return () => ends.forEach((end) => end());
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={CAVE_DRIP} />
    </>
  );
}
