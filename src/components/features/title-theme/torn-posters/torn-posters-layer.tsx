"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { PICTURE, SLEEVE, TORN_POSTERS } from "./torn-posters";

/** Once Upon a Time in... Hollywood: old film posters on a wall in the evening sun, sheet over sheet. */
export default function TornPostersLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on narrow screens the title would stand on him.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, PICTURE, SLEEVE, 96) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={TORN_POSTERS} />
    </>
  );
}
