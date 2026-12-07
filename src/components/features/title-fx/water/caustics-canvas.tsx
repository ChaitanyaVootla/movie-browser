"use client";

import { useEffect, useRef } from "react";
import { startCaustics } from "@/lib/title-fx/water/caustics";
import { mountWaterCanvas, seedFrom, WATER_HOST_STYLE } from "./water-canvas-style";

/** WebGL caustics, screen-blended over the hero. Renders nothing without WebGL2. */
export default function CausticsCanvas({ backdropSrc }: { backdropSrc: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const cv = mountWaterCanvas(host);
    const stop = startCaustics(cv, {
      seed: seedFrom(window.location.pathname),
      backdropSrc,
      onReady: () => {
        cv.style.opacity = "1";
      },
    });
    return () => {
      stop?.();
      cv.remove();
    };
  }, [backdropSrc]);
  return <div ref={ref} aria-hidden="true" style={WATER_HOST_STYLE} />;
}
