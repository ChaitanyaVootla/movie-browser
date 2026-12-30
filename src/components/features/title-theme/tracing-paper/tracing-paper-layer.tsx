"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { TRACING_PAPER } from "./plans";

/** Prison Break: three sheets of plans on the cell's wall; when they lie right, one way out lights up. */
export default function TracingPaperLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section || section.clientWidth > 1240) return undefined;
    // Tablet: the title stands beside the first face. Small laptop: beside his shoulder.
    return section.clientWidth < 1000 ? stepAside(section, TRACING_PAPER.picture, 0.525, 26) : stepAside(section, TRACING_PAPER.picture, 0.31, 74);
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={TRACING_PAPER} />
    </>
  );
}
