"use client";

import { useEffect, useRef } from "react";
import { startRainGlass } from "@/lib/title-fx/water/rain-glass";
import { mountWaterCanvas, seedFrom, WATER_HOST_STYLE } from "./water-canvas-style";

/**
 * WebGL rain on glass over the hero. It redraws the backdrop (fogged, and
 * refracted in each drop), so it needs the same image as a CORS-enabled URL.
 * Renders nothing without WebGL2 or if the image fails.
 */
export default function RainGlassCanvas({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const cv = mountWaterCanvas(host);
    const stop = startRainGlass(cv, src, {
      seed: seedFrom(src),
      onReady: () => {
        cv.style.opacity = "1";
      },
    });
    return () => {
      stop?.();
      cv.remove();
    };
  }, [src]);
  return <div ref={ref} aria-hidden="true" style={WATER_HOST_STYLE} />;
}
