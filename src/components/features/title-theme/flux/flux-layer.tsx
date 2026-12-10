"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseFluxParams } from "./params";
import { runFlux } from "./run-flux";
import styles from "./flux.module.css";

/**
 * Back to the Future: Doc's flux capacitor beside the title, a scuffed steel
 * box whose three tubes chase light into the hub. The visitor's speed is the
 * throttle: moving the pointer over the hero, and mainly scrolling, runs the
 * chase faster until, held flat out, it fires (`run-flux.ts`). A tap on the
 * box sends one strong pulse. Loaded with next/dynamic (ssr: false), so none
 * of this is in a route's entry JS. With reduced motion it is one still frame.
 */
export default function FluxLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, pace, cooldown } = parseFluxParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const box = boxRef.current;
    const light = lightRef.current;
    const section = layer?.closest("section");
    if (!layer || !box || !light || !(section instanceof HTMLElement)) return;
    // Development only: ?flux=off leaves it out (the cost check's baseline); ?fluxSeed=N fixes the rhythm.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("flux") === "off") return;
    const seed = q?.get("fluxSeed");
    return runFlux({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      box,
      light,
      params: { size, pace, cooldown },
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, pace, cooldown]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-flux="">
      <canvas ref={boxRef} className={styles.box} />
      <canvas ref={lightRef} className={styles.light} />
    </div>
  );
}
