"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { BLACK_GLASS, watched } from "./black-glass";

export default function BlackGlassLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hero = here.current?.closest("section");
    if (!hero) return undefined;
    let [x, y] = [-1, -1];
    // Somebody in the glass goes when the hand moves. A trembling one does not count.
    const moved = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) < 4) return;
      [x, y] = [e.clientX, e.clientY];
      watched.moves++;
    };
    hero.addEventListener("pointermove", moved, { passive: true });
    return () => hero.removeEventListener("pointermove", moved);
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={BLACK_GLASS} />
    </>
  );
}
