"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { heroLogo } from "../kit/surface/measure";
import { VINYL_GROOVE } from "./vinyl-groove";
import { viewFor } from "./record";

/** Moves the still to the right on narrow screens, so that his face stays free of the title; its left end is dark. */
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
    const { shift } = viewFor(box.width, { left: logo.left - box.left, top: logo.top - box.top, width: logo.width, height: logo.height }, false);
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(VINYL_GROOVE.picture));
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

/** Baby Driver: a red record seen from just above it lies there like a road by night, the title is printed on it. */
export default function VinylGrooveLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={VINYL_GROOVE} />
    </>
  );
}
