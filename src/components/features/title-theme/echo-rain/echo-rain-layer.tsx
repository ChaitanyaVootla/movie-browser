"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { watchHand } from "../one-way-glass/hand-at";
import type { SkinParams } from "../skin-params";
import { ECHO_RAIN, HAND } from "./echo-rain";

/** Daredevil: the rings of the still go on over the dark side and draw a city of rain. */
export default function EchoRainLayer(_props: { params?: SkinParams }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => (at.current ? watchHand(at.current, HAND) : undefined), []);
  return (
    <>
      <SurfaceLayer spec={ECHO_RAIN} />
      <div ref={at} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </>
  );
}
