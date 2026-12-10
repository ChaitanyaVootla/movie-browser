"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseShieldParams } from "./params";
import { runShield } from "./run-shield";
import styles from "./shield.module.css";

/**
 * Captain America: The First Avenger: the round shield standing on the logo,
 * leaning back, its paint worn at the rim. The pointer is the light on its
 * metal; a click spins it on its edge and it rings down flat like a dropped
 * lid; the next click kicks it back up (`run-shield.ts`). Loaded with
 * next/dynamic (ssr: false). With reduced motion it leans there, still.
 */
export default function ShieldLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, phoneX, drop } = parseShieldParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !canvas || !hero) return;
    // Development only: ?shield=off leaves it out (the cost check's baseline).
    const q = devQuery();
    if (q?.get("shield") === "off") return;
    return runShield({
      layer,
      section: hero.section,
      article: hero.article,
      canvas,
      params: { size, x, phoneX, drop },
      reducedMotion: prefersReducedMotion(),
    });
  }, [size, x, phoneX, drop]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-shield="">
        <canvas ref={canvasRef} className={styles.canvas} />
      </div>
    </div>
  );
}
