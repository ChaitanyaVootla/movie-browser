"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseRingParams } from "./params";
import { runOneRing } from "./run-one-ring";
import styles from "./one-ring.module.css";

/**
 * The Lord of the Rings films: the One Ring hangs in the seam beside the
 * title, comes to the visitor's pointer, its fire-writing waking as it nears;
 * a click drops it, scrolling turns it (`run-one-ring.ts`). Loaded with
 * next/dynamic (ssr: false), so none of this is in a route's entry JS. With
 * reduced motion it draws one still frame.
 */
export default function OneRingCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const warmRef = useRef<HTMLDivElement>(null);
  // Keyed on the value, so a new params object each render does not restart it.
  const { mood } = parseRingParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const warm = warmRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !warm || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?ringMood=1 previews a mood before it is authored;
    // ?ringMood=off leaves the Ring out (the cost check's baseline).
    const preview =
      process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search).get("ringMood") : null;
    if (preview === "off") return;
    const moodNow = preview !== null ? parseRingParams({ mood: preview }).mood : mood;
    return runOneRing({
      layer,
      canvas,
      warm,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { mood: moodNow },
      reducedMotion,
    });
  }, [mood]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-one-ring="">
      <div ref={warmRef} className={styles.warm} />
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
