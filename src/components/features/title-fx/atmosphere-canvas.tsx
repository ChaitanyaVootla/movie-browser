"use client";

import { useEffect, useRef } from "react";
import type { LayerSettings } from "@/lib/title-looks/types";
import { ATMOSPHERES, type Atmosphere, type AtmosphereZone } from "@/lib/title-fx/catalog";
import { atmosphereBlend, readFxColors, startAtmosphere } from "@/lib/title-fx/particles";
import styles from "./title-fx.module.css";

/**
 * The particle layer. Colors come from the title's CSS variables around it.
 * The canvas fades in, so the air settles in rather than popping on (noise
 * textures for fog and smoke bake over the first few frames). When a second
 * air kind shares the stage (`data-title-stage="fog rain"`), the engine is
 * told, so the pair thins out and styles itself for the other.
 */
function companionOf(el: Element, kind: Atmosphere): Atmosphere | null {
  const kinds = el.closest("[data-title-stage]")?.getAttribute("data-title-stage")?.split(" ") ?? [];
  const other = kinds.find((k) => k !== kind);
  return ATMOSPHERES.find((a) => a === other) ?? null;
}

// `settings` is accepted here and not yet passed on: the engine honours it in Task 4a.
export default function AtmosphereCanvas({
  kind,
  zone = "full",
}: {
  kind: Atmosphere;
  zone?: AtmosphereZone;
  settings?: LayerSettings;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.opacity = "0";
    const stop = startAtmosphere(el, kind, readFxColors(el), { zone, companion: companionOf(el, kind) });
    const raf = requestAnimationFrame(() => {
      el.style.opacity = "1";
    });
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, [kind, zone]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-zone={zone}
      className={styles.canvas}
      style={{ mixBlendMode: atmosphereBlend(kind), transition: "opacity 1.4s ease-out" }}
    />
  );
}
