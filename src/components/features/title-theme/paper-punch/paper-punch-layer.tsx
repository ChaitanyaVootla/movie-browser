"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { PAPER_PUNCH, PICTURE, RIM } from "./paper-punch";

/** My Hero Academia: a printed comic page with a fist through it; more blows come from behind. */
export default function PaperPunchLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on narrow screens the title would stand on the fist.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, PICTURE, RIM, 46) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={PAPER_PUNCH} />
    </>
  );
}
