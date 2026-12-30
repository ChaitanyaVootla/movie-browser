"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { watchHand } from "../one-way-glass/hand-at";
import type { SkinParams } from "../skin-params";
import { MIRROR_HALL, HAND } from "./mirror-hall";

/** John Wick: Chapter 2: the corridor of the still goes on to the left as a hall of turning mirrors. */
export default function MirrorHallLayer(_props: { params?: SkinParams }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => (at.current ? watchHand(at.current, HAND) : undefined), []);
  return (
    <>
      <SurfaceLayer spec={MIRROR_HALL} />
      <div ref={at} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </>
  );
}
