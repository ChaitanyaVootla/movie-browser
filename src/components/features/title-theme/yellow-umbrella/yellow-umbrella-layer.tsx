"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { gangBeside, YELLOW_UMBRELLA } from "./yellow-umbrella";

/** How I Met Your Mother: a night street in the rain, and the yellow umbrella that keeps the title dry. */
export default function YellowUmbrellaLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, YELLOW_UMBRELLA.picture, gangBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={YELLOW_UMBRELLA} />
    </>
  );
}
