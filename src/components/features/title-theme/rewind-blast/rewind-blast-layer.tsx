"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { REWIND_BLAST, theyBeside } from "./rewind-blast";

/**
 * Edge of Tomorrow: live, die, repeat. A blast of fire, boiling dust and wet sand stands still in the air beside the letters, runs back into
 * the ground and goes up again, never quite the same. The hand turns its time to and fro and looks round it.
 */
export default function RewindBlastLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, REWIND_BLAST.picture, theyBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={REWIND_BLAST} />
    </>
  );
}
