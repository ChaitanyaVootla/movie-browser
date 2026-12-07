"use client";

import { useEffect, useRef } from "react";
import { startCaustics } from "@/lib/title-fx/water/caustics";
import type { LayerSettings } from "@/lib/title-looks/types";
import { mountWaterCanvas, seedFrom, WATER_HOST_STYLE } from "./water-canvas-style";

/** The underwater view over the hero (WebGL2). Renders nothing without WebGL2. */
export default function CausticsCanvas({
  backdropSrc,
  settings,
}: {
  backdropSrc: string | null;
  settings?: LayerSettings;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Restart only when a value changes, not when the settings object is rebuilt.
  const { intensity, speed, scale, seed } = settings ?? {};
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const cv = mountWaterCanvas(host);
    const stop = startCaustics(cv, {
      seed: seedFrom(window.location.pathname),
      backdropSrc,
      settings: { intensity, speed, scale, seed },
      onReady: () => {
        cv.style.opacity = "1";
      },
    });
    return () => {
      stop?.();
      cv.remove();
    };
  }, [backdropSrc, intensity, speed, scale, seed]);
  return <div ref={ref} aria-hidden="true" style={WATER_HOST_STYLE} />;
}
