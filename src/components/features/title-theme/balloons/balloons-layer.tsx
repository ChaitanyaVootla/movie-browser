"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseBalloonsParams } from "./params";
import { runBalloons } from "./run-balloons";
import styles from "./balloons.module.css";

/**
 * Up: a bunch of party balloons tied to the title, as if the logo were the
 * house. Every balloon pulls up on its own string to one knot on the letters;
 * the bunch sways in a slow breeze, jostles and settles, and now and then one
 * slips the knot and rises away. The pointer is a hand: it pushes balloons
 * aside, a press and drag tugs the bunch on its strings (it swings back when
 * let go), a click pops one; scrolling down makes the bunch strain up, as if
 * it were lifting the page (`run-balloons.ts`). Loaded with next/dynamic
 * (ssr: false). With reduced motion the bunch is one still, composed frame.
 */
export default function BalloonsLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, count, sway, side, escapeMin, escapeMax, faceX, faceY, faceR, face2X, face2Y, face2R } = parseBalloonsParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?balloons=off leaves it out (the cost check's baseline);
    // ?balloonsSeed=N replays one bunch.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("balloons") === "off") return;
    const seed = q?.get("balloonsSeed");
    return runBalloons({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      canvas,
      params: { size, count, sway, side, escapeMin, escapeMax, faceX, faceY, faceR, face2X, face2Y, face2R },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, count, sway, side, escapeMin, escapeMax, faceX, faceY, faceR, face2X, face2Y, face2R]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-balloons="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
