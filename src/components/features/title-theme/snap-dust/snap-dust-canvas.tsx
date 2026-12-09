"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSnapParams } from "./params";
import { runSnapDust } from "./run-snap-dust";
import styles from "./snap-dust.module.css";

/**
 * Avengers: Infinity War and Endgame. The title logo is the snap's subject:
 * half its letters turn to ash and drift away (Infinity War), or come home as
 * ash (Endgame, variant "return"). See `run-snap-dust.ts`. Loaded with
 * next/dynamic (ssr: false), so none of this is in a route's entry JS. With
 * reduced motion nothing happens: the plain logo stays.
 */
export default function SnapDustCanvas({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { variant, flakes } = parseSnapParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const container = layer?.parentElement;
    const hero = layer?.closest("[data-hero-root]");
    const hold = container?.querySelector<HTMLElement>("[data-snap-hold]") ?? null;
    const release = () => hold?.setAttribute("data-snap-ready", "");
    if (!layer || !canvas || !container || !(hero instanceof HTMLElement)) {
      release();
      return;
    }
    // Development only: ?snapDust=off leaves the prop out (the cost check's baseline).
    const off =
      process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("snapDust") === "off";
    const ctx = canvas.getContext("2d");
    if (off || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      release();
      return;
    }
    return runSnapDust({
      layer,
      canvas,
      ctx,
      container,
      hero,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      hold,
      variant,
      flakes,
    });
  }, [variant, flakes]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className={variant === "snap" ? `${styles.layer} ${styles.fade}` : styles.layer}
      data-snap-dust={variant}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
