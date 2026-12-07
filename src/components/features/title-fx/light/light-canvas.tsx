"use client";

import { useEffect, useRef } from "react";
import { lightBlend, readLightColors, startLight, type LightKind } from "@/lib/title-fx/light/engine";
import styles from "../light.module.css";

/** The light canvas. Colors come from the title's CSS variables around it. */
export default function LightCanvas({ kind, backdropSrc }: { kind: LightKind; backdropSrc?: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return startLight(el, kind, { colors: readLightColors(el), backdropSrc });
  }, [kind, backdropSrc]);
  return <canvas ref={ref} aria-hidden="true" className={styles.canvas} style={{ mixBlendMode: lightBlend(kind) }} />;
}
