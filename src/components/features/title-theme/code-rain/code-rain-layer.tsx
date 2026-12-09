"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseCodeRainParams } from "./params";
import { runCodeRain } from "./run-code-rain";
import styles from "./code-rain.module.css";

/**
 * The Matrix: the digital rain falling in the dark beside the title over a
 * live-action still (`run-code-rain.ts`). Purely decorative: aria-hidden,
 * pointer-events none, input read passively on window. With reduced motion it
 * draws one still frame, the streams frozen mid-fall.
 *
 * Loaded with next/dynamic (ssr: false), so none of this is in entry JS.
 */
export default function CodeRainLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Params arrive as a fresh object each render; key the effect on their content.
  const key = JSON.stringify(parseCodeRainParams(params));

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!layer || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const parsed = parseCodeRainParams(JSON.parse(key) as SkinParams);
    return runCodeRain({ canvas, ctx, layer, params: parsed, reducedMotion });
  }, [key]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-code-rain="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
