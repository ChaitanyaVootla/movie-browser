"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { SIX_PAINTS } from "./six-paints";
import { shiftStill } from "./still-shift";

/** Reservoir Dogs: six thick paints run down round the title; the still makes room for them. */
export default function SixPaintsLayer() {
  const mark = useRef<HTMLSpanElement>(null);
  // Before the surface measures the still.
  useLayoutEffect(() => (mark.current ? shiftStill(mark.current, SIX_PAINTS.picture) : undefined), []);
  return (
    <>
      <span ref={mark} hidden />
      <SurfaceLayer spec={SIX_PAINTS} />
    </>
  );
}
