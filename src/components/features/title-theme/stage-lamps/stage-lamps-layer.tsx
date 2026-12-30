"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { heroLogo } from "../kit/surface/measure";
import { STAGE_LAMPS } from "./stage-lamps";
import { wallFor } from "./wall";

/** Moves the still to the right on narrower screens, so that the guitarist stays free of the wall and the title; its left end is dark. */
function stepAside(section: HTMLElement): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = "";
    moved = [];
  };
  const fit = () => {
    const logo = heroLogo(section)?.getBoundingClientRect();
    const box = section.getBoundingClientRect();
    undo();
    if (!logo?.width || box.width < 768) return;
    const { shift } = wallFor(box.width, { left: logo.left - box.left, top: logo.top - box.top, width: logo.width, height: logo.height }, false);
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(STAGE_LAMPS.picture));
    for (const img of moved) img.style.transform = shift > 0 ? `translateX(${Math.round(shift)}px)` : "";
  };
  fit();
  const sizes = new ResizeObserver(fit);
  sizes.observe(section);
  // Its picture may come after the hero has its size.
  const title = heroLogo(section);
  if (title) sizes.observe(title);
  return () => {
    sizes.disconnect();
    undo();
  };
}

/** Bohemian Rhapsody: the picture's own lamp rig goes on as a whole wall of old lamps, the title is a sign of bulbs in front of it. */
export default function StageLampsLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={STAGE_LAMPS} />
    </>
  );
}
