"use client";

import { useLayoutEffect, useRef } from "react";
import { MeshLayer } from "../kit/mesh/mesh-layer";
import { stepAside } from "../wet-oil/step-aside";
import { STAIR_SPRING, TOYS } from "./stair-spring";

/** Toy Story 2: the steel spring walks over the title. */
export default function StairSpringLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the stage measures the hero: on tablets the toys go a little to the right of the title.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section && section.clientWidth < 1000 ? stepAside(section, STAIR_SPRING.picture, () => TOYS, 10) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <MeshLayer spec={STAIR_SPRING} />
    </>
  );
}
