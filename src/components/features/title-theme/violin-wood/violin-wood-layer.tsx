"use client";

import { useLayoutEffect, useRef } from "react";
import { moveStill } from "../nailed-door/aside";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { heBeside } from "./pose";
import { VIOLIN } from "./violin";

/** Sherlock Holmes: his violin before us in his dark room; every string draws a figure of dust and makes the flies turn. */
export default function ViolinWoodLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? moveStill(section, VIOLIN.picture, heBeside) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={VIOLIN} />
    </>
  );
}
