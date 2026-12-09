"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTesseractParams } from "./params";
import { runTesseract } from "./run-tesseract";
import styles from "./tesseract.module.css";

/**
 * The Avengers: the Tesseract floats beside the title, a glass cube with a
 * cloud of blue-white energy turning inside it. A pointer near brightens it
 * and draws arcs toward it, a click on empty hero space opens a portal ring,
 * scrolling turns it (`run-tesseract.ts`). Loaded with next/dynamic
 * (ssr: false), so none of this is in a route's entry JS. With reduced motion
 * it draws one still, lit frame.
 */
export default function TesseractCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, energy, seed } = parseTesseractParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const light = lightRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !light || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?tesseract=off leaves the cube out (the cost check's baseline).
    const preview =
      process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search).get("tesseract") : null;
    if (preview === "off") return;
    return runTesseract({
      layer,
      canvas,
      light,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      ringClass: styles.ring ?? "",
      params: { size, energy, seed },
      reducedMotion,
    });
  }, [size, energy, seed]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-tesseract="">
      <div ref={lightRef} className={styles.light} />
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
