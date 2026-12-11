"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseShieldParams } from "./params";
import { runShield } from "./run-shield";
import styles from "./shield.module.css";

/**
 * Captain America: The First Avenger: the round shield leaning on a stack of
 * wartime crates beside the logo, its paint worn at the rim. The pointer is
 * the light on its metal; a click takes it up, holds it a beat and throws it
 * in a long curve across the hero and back onto the crates (`run-shield.ts`).
 * Loaded with next/dynamic (ssr: false). With reduced motion it leans there, still.
 */
export default function ShieldLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cratesRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, gap, phoneX, drop, reach } = parseShieldParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const crates = cratesRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !canvas || !crates || !hero) return;
    // Development only: ?shield=off leaves it out (the cost check's baseline).
    const q = devQuery();
    if (q?.get("shield") === "off") return;
    return runShield({
      layer,
      section: hero.section,
      article: hero.article,
      canvas,
      crates,
      params: { size, gap, phoneX, drop, reach },
      reducedMotion: prefersReducedMotion(),
    });
  }, [size, gap, phoneX, drop, reach]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-shield="">
        <canvas ref={cratesRef} className={styles.canvas} />
        <canvas ref={canvasRef} className={styles.canvas} />
      </div>
    </div>
  );
}
