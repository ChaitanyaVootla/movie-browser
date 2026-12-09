"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTotemParams } from "./params";
import { runTotem } from "./run-totem";
import styles from "./totem.module.css";

/**
 * Inception: Cobb's spinning top stands on the roof in the still. It spins,
 * wobbles, nearly falls and never does; the pointer nudges it, a click flicks
 * it upright, and scrolling the hero away lets the wobble grow until the cut
 * to black (`run-totem.ts`). Loaded with next/dynamic (ssr: false), so none of
 * this is in a route's entry JS. With reduced motion it draws one still frame.
 */
export default function TotemCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, pace, depth } = parseTotemParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    // Development only: ?totem=off leaves the top out (the cost check's baseline).
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("totem") === "off") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return runTotem({
      canvas,
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { size, pace, depth },
      reducedMotion,
    });
  }, [size, pace, depth]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-totem="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
