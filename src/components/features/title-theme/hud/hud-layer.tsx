"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseHudParams } from "./params";
import { runHud } from "./run-hud";
import styles from "./hud.module.css";

/**
 * Iron Man: what Tony sees from inside the helmet. JARVIS's targeting reticle
 * (three broken rings turning, a tick ring counting, a bracket box, two readout
 * bars, a horizon line) scans in the dark seam beside the title and glides
 * between spots of the empty left. It tracks the pointer with a spring's lag,
 * locks on when the pointer rests, frames a real control (Trailer, Watch) when
 * the pointer is on it, fires a repulsor blast at the target on a click while
 * locked on (a ring ping otherwise), tilts its horizon with scroll and
 * powers down as the hero leaves (`run-hud.ts`). Loaded with next/dynamic
 * (ssr: false). With reduced motion: the reticle at rest, still.
 */
export default function HudLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, homeX, homeY, suitX, glideEvery } = parseHudParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const fx = fxRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !fx || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?hud=off leaves it out (the cost check's baseline); ?hudSeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("hud") === "off") return;
    const seed = q?.get("hudSeed");
    return runHud({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      canvas,
      fx,
      params: { size, homeX, homeY, suitX, glideEvery },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, homeX, homeY, suitX, glideEvery]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-hud="">
      <canvas ref={fxRef} className={styles.fx} width={0} height={0} />
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
