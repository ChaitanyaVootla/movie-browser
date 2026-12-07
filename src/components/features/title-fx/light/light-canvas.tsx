"use client";

import { useEffect, useRef } from "react";
import type { LayerSettings } from "@/lib/title-looks/types";
import { lightBlend, readLightColors, startLight, type LightKind } from "@/lib/title-fx/light/engine";
import styles from "../light.module.css";

/** The light canvas. Colors come from the title's CSS variables around it. */
export default function LightCanvas({
  kind,
  backdropSrc,
  settings,
}: {
  kind: LightKind;
  backdropSrc?: string | null;
  settings?: LayerSettings;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Restart only when the settings' values change, not their object identity.
  const key = settings ? JSON.stringify(settings) : "";
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const parsed: LayerSettings | undefined = key ? (JSON.parse(key) as LayerSettings) : undefined;
    return startLight(el, kind, { colors: readLightColors(el), backdropSrc, settings: parsed });
  }, [kind, backdropSrc, key]);
  return <canvas ref={ref} aria-hidden="true" className={styles.canvas} style={{ mixBlendMode: lightBlend(kind) }} />;
}
