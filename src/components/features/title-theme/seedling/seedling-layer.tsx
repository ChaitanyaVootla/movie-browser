"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseSeedlingParams } from "./params";
import { runSeedling } from "./run-seedling";
import styles from "./seedling.module.css";

/**
 * WALL·E: the seedling in the old boot, standing on the logo. The pointer is
 * the light: the stem leans to it and the leaves turn their faces to it,
 * slowly; a click or tap makes it put out one more leaf (`run-seedling.ts`).
 * Loaded with next/dynamic (ssr: false). With reduced motion it stands still.
 */
export default function SeedlingLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const bootRef = useRef<HTMLCanvasElement>(null);
  const plantRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, phoneX, drop, leaves, breeze } = parseSeedlingParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const boot = bootRef.current;
    const plant = plantRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !boot || !plant || !hero) return;
    // Development only: ?seedling=off leaves it out (the cost check's baseline); ?seedlingSeed=N replays.
    const q = devQuery();
    if (q?.get("seedling") === "off") return;
    const seed = q?.get("seedlingSeed");
    return runSeedling({
      layer,
      section: hero.section,
      article: hero.article,
      boot,
      plant,
      params: { size, x, phoneX, drop, leaves, breeze },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, phoneX, drop, leaves, breeze]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-seedling="">
        <canvas ref={bootRef} className={styles.boot} />
        <canvas ref={plantRef} className={styles.plant} />
      </div>
    </div>
  );
}
