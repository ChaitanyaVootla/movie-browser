"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { moveStill } from "../nailed-door/aside";
import type { SkinParams } from "../skin-params";
import { chairBeside, PUPPET_STRINGS } from "./puppet-strings";

/** The Godfather Part II: the letters hang on strings; somebody up there holds them. */
export default function PuppetStringsLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, PUPPET_STRINGS.picture, chairBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={PUPPET_STRINGS} />
    </>
  );
}
