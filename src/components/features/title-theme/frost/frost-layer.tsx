"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseFrostParams } from "./params";
import { runFrost } from "./run-frost";
import styles from "./frost.module.css";

/**
 * Frozen: fern frost grows in from the hero's left edge and top-left corner,
 * the same frost as on the glass behind Elsa, continuing onto the dark title
 * area. It rests, then its outer part melts back and regrows. Rest the pointer
 * on the dark and a crystal seeds there; move slowly and frost follows; click
 * or tap for a burst (`run-frost.ts`). Loaded with next/dynamic (ssr: false).
 */
export default function FrostLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, reach, every, strength } = parseFrostParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?frost=off leaves it out (the cost check's baseline); ?frostSeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("frost") === "off") return;
    const seed = q?.get("frostSeed");
    return runFrost({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      canvas,
      params: { size, reach, every, strength },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, reach, every, strength]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-frost="">
      <div className={styles.film} />
      <canvas ref={canvasRef} className={styles.ice} />
    </div>
  );
}
