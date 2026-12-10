"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSootParams } from "./params";
import { runSootSprites } from "./run-soot-sprites";
import styles from "./soot-sprites.module.css";

/**
 * Spirited Away: a shy crowd of soot sprites living on the title's letters,
 * some carrying coal, hiding from the pointer behind the letters and swarming
 * to thrown star candy (`run-soot-sprites.ts`). Loaded with next/dynamic
 * (ssr: false), so none of this is in a route's entry JS. With reduced motion
 * it draws one composed still.
 */
export default function SootSpritesLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the serialised params, so a new object each render does not restart it.
  const key = JSON.stringify(params ?? {});

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!layer || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const raw = JSON.parse(key) as Record<string, number | string>;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?soot=off leaves it out (the cost check's baseline);
    // ?sootSeed=N replays one crowd; ?sootCandy=x,y throws candy there (shares of the hero).
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("soot") === "off") return;
    const seed = q?.get("sootSeed");
    const parsed = parseSootParams(seed ? { ...raw, seed } : raw);
    const candy = q?.get("sootCandy")?.split(",").map(Number);
    return runSootSprites({
      layer,
      canvas,
      ctx,
      params: parsed,
      reducedMotion,
      candyAt: candy && candy.length === 2 && candy.every(Number.isFinite) ? { x: candy[0], y: candy[1] } : null,
    });
  }, [key]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-soot-sprites="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
