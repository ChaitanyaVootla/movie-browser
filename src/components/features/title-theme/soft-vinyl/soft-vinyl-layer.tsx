"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { heroLogo } from "../kit/surface/measure";
import { aside, SOFT_VINYL } from "./soft-vinyl";

/** Where there is not enough room beside the figure for the big title he stands a little smaller. */
function stepAside(section: HTMLElement): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = img.style.transformOrigin = "";
    moved = [];
  };
  const fit = () => {
    const logo = heroLogo(section)?.getBoundingClientRect();
    const box = section.getBoundingClientRect();
    undo();
    if (!logo?.width) return;
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(SOFT_VINYL.picture) && img.offsetWidth > 0);
    for (const img of moved) {
      const way = aside(box.width, box.height, img.offsetWidth, img.offsetHeight, logo.left - box.left);
      if (!way) continue;
      img.style.transformOrigin = "100% 0";
      img.style.transform = `translate(${Math.round(way.right)}px, ${Math.round(way.down)}px) scale(${way.scale.toFixed(4)})`;
    }
  };
  fit();
  const sizes = new ResizeObserver(fit);
  sizes.observe(section);
  const title = heroLogo(section);
  if (title) sizes.observe(title);
  return () => {
    sizes.disconnect();
    undo();
  };
}

/** Big Hero 6: the title as a huge soft balloon that can be squeezed. */
export default function SoftVinylLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={SOFT_VINYL} />
    </>
  );
}
