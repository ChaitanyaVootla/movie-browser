"use client";

import { useLayoutEffect, useRef } from "react";
import { watchPointer } from "../cave-drip/pointer";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { HER, MESH_SKIN } from "./mesh-skin";

/** Ex Machina: a skin of metal net over the dark side, and something under it that comes to the hand. */
export default function MeshSkinLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return undefined;
    const ends = [stepAside(section, MESH_SKIN.picture, HER, 48), watchPointer(section)];
    return () => ends.forEach((end) => end());
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={MESH_SKIN} />
    </>
  );
}
