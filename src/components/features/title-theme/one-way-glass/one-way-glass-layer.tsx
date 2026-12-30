"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { watchHand } from "./hand-at";
import { HAND, ONE_WAY_GLASS } from "./one-way-glass";

/** The Departed: the still's grey room goes on as a one-way mirror with a red room behind it. */
export default function OneWayGlassLayer() {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => (at.current ? watchHand(at.current, HAND) : undefined), []);
  return (
    <>
      <SurfaceLayer spec={ONE_WAY_GLASS} />
      <div ref={at} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </>
  );
}
