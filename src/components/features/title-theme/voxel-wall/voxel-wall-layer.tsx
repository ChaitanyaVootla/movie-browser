"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { aside } from "./layout";
import { VOXEL_WALL } from "./voxel-wall";

/** Where title and texts would lie on his face the still stands a little smaller or higher; the wall fills what it leaves. */
function stepAside(section: HTMLElement): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = img.style.transformOrigin = "";
    moved = [];
  };
  const fit = () => {
    const box = section.getBoundingClientRect();
    undo();
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(VOXEL_WALL.picture) && img.offsetWidth > 0);
    for (const img of moved) {
      const way = aside(box.width, box.height, img.offsetWidth);
      if (!way) continue;
      img.style.transformOrigin = "100% 0";
      img.style.transform = `translateY(${way.down}px) scale(${way.scale.toFixed(4)})`;
    }
  };
  fit();
  const sizes = new ResizeObserver(fit);
  sizes.observe(section);
  return () => {
    sizes.disconnect();
    undo();
  };
}

/** Ready Player One: a wall of lit cubes that shows picture and title and can be pushed in. */
export default function VoxelWallLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? stepAside(section) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={VOXEL_WALL} />
    </>
  );
}
