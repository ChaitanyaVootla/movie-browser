"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { GALAXY_MARBLE } from "./galaxy-marble";

/** The first man's head begins here in the still. */
const HEAD = 0.612;

/** Men in Black: a whole galaxy in a small glass ball, beside the title. */
export default function GalaxyMarbleLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on a narrow screen the title would stand on his face.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, GALAXY_MARBLE.picture, HEAD, 6) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={GALAXY_MARBLE} />
    </>
  );
}
