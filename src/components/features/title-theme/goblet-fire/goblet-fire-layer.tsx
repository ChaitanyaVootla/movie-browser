"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseGobletParams } from "./params";
import { runGobletFire } from "./run-goblet-fire";
import styles from "./goblet-fire.module.css";

/**
 * Harry Potter and the Goblet of Fire: the Goblet stands on the title, its
 * tall blue-white flame licking slowly upward. The flame leans away from a
 * moving pointer like a draught and reaches up to one held above it; a click
 * or tap makes the Goblet choose: the flame turns red, swells and throws out a
 * scrap of parchment that burns from its edges as it flutters down beside the
 * title, then settles back to blue (`run-goblet-fire.ts`). Loaded with
 * next/dynamic (ssr: false). With reduced motion: one composed still.
 */
export default function GobletFireLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrapRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const glowRedRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, cooldown } = parseGobletParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const scrap = scrapRef.current;
    const glow = glowRef.current;
    const glowRed = glowRedRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !scrap || !glow || !glowRed || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?gobletFire=off leaves it out (the cost check's baseline);
    // ?gobletSeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("gobletFire") === "off") return;
    const seed = q?.get("gobletSeed");
    return runGobletFire({
      layer,
      canvas,
      scrap,
      glow,
      glowRed,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { size, x, cooldown },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, cooldown]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-goblet-fire="">
      <div ref={glowRef} className={styles.glow} />
      <div ref={glowRedRef} className={`${styles.glow} ${styles.red}`} />
      <canvas ref={canvasRef} className={styles.canvas} />
      <canvas ref={scrapRef} className={styles.scrap} />
    </div>
  );
}
