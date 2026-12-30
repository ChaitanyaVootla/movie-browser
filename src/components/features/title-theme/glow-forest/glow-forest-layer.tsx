"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { FOREST, sheBeside } from "./forest";

/** The 100: the wood that glows at night, and the butterflies that light it. */
export default function GlowForestLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, FOREST.picture, sheBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={FOREST} />
    </>
  );
}
