"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { heBeside, RED_CAPE } from "./red-cape";

/** Man of Steel: the cape he wears flies on out of the picture, over the whole dark side, behind the title. */
export default function RedCapeLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, RED_CAPE.picture, heBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={RED_CAPE} />
    </>
  );
}
