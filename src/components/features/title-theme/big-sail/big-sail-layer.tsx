"use client";

import { useLayoutEffect, useRef } from "react";
import { MeshLayer } from "../kit/mesh/mesh-layer";
import { moveStill } from "../nailed-door/aside";
import type { SkinParams } from "../skin-params";
import { BIG_SAIL, crewBeside } from "./big-sail";

/** One Piece: the title on a huge old sail; the hand is the wind. */
export default function BigSailLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the stage measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, BIG_SAIL.picture, crewBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <MeshLayer spec={BIG_SAIL} />
    </>
  );
}
