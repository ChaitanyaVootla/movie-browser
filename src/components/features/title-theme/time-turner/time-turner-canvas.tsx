"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTurnerParams } from "./params";
import { runTimeTurner } from "./run-time-turner";
import styles from "./time-turner.module.css";

/**
 * Prisoner of Azkaban: Hermione's Time-Turner hangs on its chain in the seam
 * beside the title, its two rings turning on different axes and the sand in its
 * glass always falling toward the ground. A pointer near it speeds time up, a
 * click turns it (three spins, everything runs backwards), and scrolling winds
 * it forward and back (`run-time-turner.ts`). Loaded with next/dynamic (ssr:
 * false), so none of this is in a route's entry JS. With reduced motion it draws
 * one still frame.
 */
export default function TimeTurnerCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { speed, sand } = parseTurnerParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?timeTurner=off leaves it out (the cost check's baseline).
    const preview =
      process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search).get("timeTurner") : null;
    if (preview === "off") return;
    return runTimeTurner({
      layer,
      canvas,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { speed, sand },
      reducedMotion,
    });
  }, [speed, sand]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-time-turner="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
