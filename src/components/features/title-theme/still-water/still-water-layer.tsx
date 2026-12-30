"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { watchHand } from "./hand-at";
import { HAND, STILL_WATER } from "./still-water";

/** X-Men: Days of Future Past: the still's hanging spray goes on as one great splash that stands still in the air. */
export default function StillWaterLayer() {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => (at.current ? watchHand(at.current, HAND) : undefined), []);
  return (
    <>
      <SurfaceLayer spec={STILL_WATER} />
      <div ref={at} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </>
  );
}
