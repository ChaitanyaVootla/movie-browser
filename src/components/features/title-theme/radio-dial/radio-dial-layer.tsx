"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { RADIO_DIAL, SHE } from "./radio";
import { stepAside } from "./step-aside";

/** Mockingjay - Part 1: the front of an old radio, its scale lit by the fire of the picture. */
export default function RadioDialLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, RADIO_DIAL.picture, SHE, 165) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={RADIO_DIAL} />
    </>
  );
}
