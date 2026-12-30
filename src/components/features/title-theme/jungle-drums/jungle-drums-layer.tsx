"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { moveStill } from "../nailed-door/aside";
import type { SkinParams } from "../skin-params";
import { DRUM, groupBehind } from "./drum";

/** Jumanji: Welcome to the Jungle: a huge old drum in the still's torchlight, the title on its skin; the jungle answers it. */
export default function JungleDrumsLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, DRUM.picture, groupBehind) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={DRUM} />
    </>
  );
}
