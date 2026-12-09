"use client";

import { useEffect, useRef } from "react";
import { bandMask, resolveBand } from "@/lib/title-fx/particles/look";
import { startRainGlass } from "@/lib/title-fx/water/rain-glass";
import type { LayerSettings } from "@/lib/title-looks/types";
import { mountWaterCanvas, seedFrom, WATER_HOST_STYLE } from "./water-canvas-style";

/**
 * WebGL rain on glass over the hero. It redraws the backdrop inside each drop
 * (refracted), so it needs the same image as a CORS-enabled URL.
 * Renders nothing without WebGL2 or if the image fails.
 */
export default function RainGlassCanvas({ src, settings }: { src: string; settings?: LayerSettings }) {
  const ref = useRef<HTMLDivElement>(null);
  // Restart only when a value changes, not when the settings object is rebuilt.
  const { intensity, speed, scale, seed } = settings ?? {};
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const cv = mountWaterCanvas(host);
    const stop = startRainGlass(cv, src, {
      seed: seedFrom(src),
      settings: { intensity, speed, scale, seed },
      onReady: () => {
        cv.style.opacity = "1";
      },
    });
    return () => {
      stop?.();
      cv.remove();
    };
  }, [src, intensity, speed, scale, seed]);
  // A look's band: a CSS mask on the host (no per-frame cost).
  const mask = bandMask(resolveBand(settings?.band));
  const style = mask ? { ...WATER_HOST_STYLE, maskImage: mask, WebkitMaskImage: mask } : WATER_HOST_STYLE;
  return <div ref={ref} aria-hidden="true" style={style} />;
}
