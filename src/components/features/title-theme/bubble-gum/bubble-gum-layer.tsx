"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { BUBBLE_GUM } from "./gum";

/** Sex Education: the title is the gum somebody chews to the hymn. */
export default function BubbleGumLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section || section.clientWidth > 1240) return undefined;
    // Tablet: the title only touches the first singer's sleeve. Small laptop: it stands beside him.
    return section.clientWidth < 1000 ? stepAside(section, BUBBLE_GUM.picture, 0.235, -100) : stepAside(section, BUBBLE_GUM.picture, 0.27, 8);
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={BUBBLE_GUM} />
    </>
  );
}
