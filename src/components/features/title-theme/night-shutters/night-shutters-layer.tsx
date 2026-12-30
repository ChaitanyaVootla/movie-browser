"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { clamp } from "../kit/geometry";
import { SurfaceLayer } from "../kit/surface";
import { NIGHT_SHUTTERS } from "./night-shutters";
import type { WideLandSpec } from "./wide-land";
import { WideLand } from "./wide-land-layer";

/** The bridge's pier, its cables and the river run on to the house. He begins at 0.41 of the still. */
const STREET: WideLandSpec = { picture: NIGHT_SHUTTERS.picture, end: ({ logo }) => logo.left + logo.width + 166 * clamp(logo.width / 500, 0.6, 1.35), piece: [0, 0.33], melt: 0, dim: 0.45, soft: 5 };

/** The steel shutters of his house: the title is cut through them and the last light comes in. */
export default function NightShuttersLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero: on narrow screens he walks beside the window, not behind the title.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section, NIGHT_SHUTTERS.picture, 0.415, 46) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <WideLand spec={STREET} />
      <SurfaceLayer spec={NIGHT_SHUTTERS} />
    </>
  );
}
