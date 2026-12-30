"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { STEEL_WING, theyBeside } from "./steel-wing";

/** The Falcon and the Winter Soldier: a wing of steel feathers opens from behind them over the dark side, behind the title. */
export default function SteelWingLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, STEEL_WING.picture, theyBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={STEEL_WING} />
    </>
  );
}
