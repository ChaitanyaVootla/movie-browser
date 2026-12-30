"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { HORSE, PIANO_ROLL, RIDER } from "./roll";

/** Westworld: a roll of punched paper before the low sun; it always comes round to the same title again. */
export default function PianoRollLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return undefined;
    // On a tablet there is room for one rider only: her horse's head stays behind the paper.
    return section.clientWidth < 1000 ? stepAside(section, PIANO_ROLL.picture, RIDER, 62) : stepAside(section, PIANO_ROLL.picture, HORSE, 78);
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={PIANO_ROLL} />
    </>
  );
}
