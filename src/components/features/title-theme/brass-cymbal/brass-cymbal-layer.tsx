"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { heroLogo } from "../kit/surface/measure";
import { BRASS_CYMBAL } from "./brass-cymbal";
import { stand } from "./stand";

/** Moves the still to the right where the plate would cover him; its left part is black, so nobody sees it. */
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
    const { shift } = stand(box.width, { left: logo.left - box.left, top: logo.top - box.top, width: logo.width, height: logo.height }, false);
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(BRASS_CYMBAL.picture));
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

/** Whiplash: the title is stamped like a maker's mark on one gigantic hammered cymbal in the still's stage light. */
export default function BrassCymbalLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={BRASS_CYMBAL} />
    </>
  );
}
