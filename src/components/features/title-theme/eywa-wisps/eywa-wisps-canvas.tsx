"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { defaultTintForScope, parseEywaParams } from "./params";
import { runEywaWisps } from "./run-eywa-wisps";
import styles from "./eywa-wisps.module.css";

/**
 * Avatar / The Way of Water: woodsprites drifting beside the title that come
 * to the visitor's pointer (`run-eywa-wisps.ts`). Loaded with next/dynamic
 * (ssr: false), so none of this is in a route's entry JS. With reduced motion
 * it draws one still frame.
 */
export default function EywaWispsCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Parsed inside the effect (the default tint reads the page's theme scope),
  // keyed on the serialised params so a new object each render does not restart it.
  const key = JSON.stringify(params ?? {});

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!layer || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const raw = JSON.parse(key) as Record<string, number | string>;
    const scope = layer.closest("[data-title-theme]")?.getAttribute("data-title-theme");
    const parsed = parseEywaParams(raw, defaultTintForScope(scope));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return runEywaWisps({ canvas, ctx, layer, params: parsed, reducedMotion });
  }, [key]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-eywa-wisps="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
