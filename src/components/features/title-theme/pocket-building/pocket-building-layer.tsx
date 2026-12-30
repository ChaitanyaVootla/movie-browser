"use client";

import { useLayoutEffect, useRef } from "react";
import { ownSide } from "../pay-phone/own-side";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { besideTitle, POCKET_BUILDING } from "./pocket-building";

/** Ant-Man and the Wasp: an office building with a handle and wheels stands on the ground beside them. */
export default function PocketBuildingLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? ownSide(section, POCKET_BUILDING.picture, besideTitle) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={POCKET_BUILDING} />
    </>
  );
}
