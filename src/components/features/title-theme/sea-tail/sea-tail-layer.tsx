"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { jackBeside } from "./place";
import { SEA_TAIL } from "./sea-tail";

/**
 * On Stranger Tides: a mermaid's tail out of the night sea beside the title, lit through by the burning ships. She follows the hand under the
 * water, comes up where it is touched and strikes; the third time all of them come.
 */
export default function SeaTailLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, SEA_TAIL.picture, jackBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={SEA_TAIL} />
    </>
  );
}
