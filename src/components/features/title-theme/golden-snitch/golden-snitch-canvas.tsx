"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSnitchParams } from "./params";
import { runGoldenSnitch } from "./run-golden-snitch";
import styles from "./golden-snitch.module.css";

/**
 * The Harry Potter films: the Golden Snitch darts about the hero, flees the
 * pointer and can be caught (`run-golden-snitch.ts`). Loaded with
 * next/dynamic (ssr: false), so none of this is in a route's entry JS. With
 * reduced motion it draws one still frame.
 */
export default function GoldenSnitchCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { mood, size, words } = parseSnitchParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?snitchMood=0.8 previews a mood before it is authored;
    // ?snitchMood=off leaves the Snitch out (the cost check's baseline).
    const preview =
      process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search).get("snitchMood") : null;
    if (preview === "off") return;
    const moodNow = preview !== null ? parseSnitchParams({ mood: preview }).mood : mood;
    return runGoldenSnitch({
      canvas,
      ctx,
      skin: layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { mood: moodNow, size, words },
      reducedMotion,
    });
  }, [mood, size, words]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-golden-snitch="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
