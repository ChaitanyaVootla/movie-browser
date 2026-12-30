"use client";

import { useLayoutEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { heroLogo } from "../kit/surface/measure";
import { aside, LIFT } from "./layout";
import { pointer, WOODEN_BLOCKS } from "./wooden-blocks";

/** Makes the still a little smaller and moves it to the right, so that the toys sit beside the blocks and not behind them. */
function stepAside(section: HTMLElement): () => void {
  let moved: HTMLImageElement[] = [];
  const undo = () => {
    for (const img of moved) img.style.transform = img.style.transformOrigin = img.style.maskImage = "";
    moved = [];
  };
  const fit = () => {
    const logo = heroLogo(section)?.getBoundingClientRect();
    const box = section.getBoundingClientRect();
    undo();
    if (!logo?.width) return;
    moved = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(WOODEN_BLOCKS.picture) && img.offsetWidth > 0);
    for (const img of moved) {
      if (box.width < 768) {
        img.style.transform = `translateY(${-LIFT}px)`;
        continue;
      }
      const { scale, shift } = aside(box.width, box.height, img.offsetWidth, logo.left - box.left);
      img.style.transformOrigin = "100% 0";
      // It ends above the foot of the hero now: softly.
      if (scale < 1) img.style.maskImage = "linear-gradient(#000 84%, transparent 99%)";
      img.style.transform = `translateX(${shift}px) scale(${scale.toFixed(4)})`;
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

/** Whether the hand still holds a block: the surface tells a prop of strokes, not of their end. */
function watchHand(): () => void {
  const down = () => (pointer.down = true);
  const up = () => (pointer.down = false);
  window.addEventListener("pointerdown", down, { passive: true });
  for (const name of ["pointerup", "pointercancel", "blur"] as const) window.addEventListener(name, up, { passive: true });
  return () => {
    window.removeEventListener("pointerdown", down);
    for (const name of ["pointerup", "pointercancel", "blur"] as const) window.removeEventListener(name, up);
  };
}

/** Toy Story 3: the title in worn wooden blocks on the porch of the still. */
export default function WoodenBlocksLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return;
    const [back, away] = [stepAside(section), watchHand()];
    return () => {
      back();
      away();
    };
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={WOODEN_BLOCKS} />
    </>
  );
}
