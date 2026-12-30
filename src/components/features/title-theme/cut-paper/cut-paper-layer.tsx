"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { CUT_PAPER, PICTURE } from "./cut-paper";

/** South Park: hills, firs, clouds and letters of construction paper, moved twelve times a second. */
export default function CutPaperLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on narrow screens the title would stand on the sign and the boys.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, PICTURE, 0, 16) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={CUT_PAPER} />
    </>
  );
}
