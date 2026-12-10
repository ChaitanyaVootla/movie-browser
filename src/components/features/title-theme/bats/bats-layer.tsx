"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseBatsParams } from "./params";
import { runBats } from "./run-bats";
import styles from "./bats.module.css";

/**
 * Batman Begins: bats hanging under the letters of the logo, wings folded
 * (from the top edge of the hero when a tagline leaves no room under the letters).
 * The pointer startles the nearest ones off (they come back to their own
 * letters); a click sends the whole colony out into the picture and back
 * (`run-bats.ts`). Loaded with next/dynamic (ssr: false). With reduced motion
 * they hang still.
 */
export default function BatsLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const roostRef = useRef<HTMLCanvasElement>(null);
  const airRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, count, restless, ceiling } = parseBatsParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const roost = roostRef.current;
    const air = airRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !roost || !air || !hero) return;
    // Development only: ?bats=off leaves them out (the cost check's baseline); ?batsSeed=N replays.
    const q = devQuery();
    if (q?.get("bats") === "off") return;
    const seed = q?.get("batsSeed");
    return runBats({
      layer,
      section: hero.section,
      article: hero.article,
      roost,
      air,
      params: { size, count, restless, ceiling },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, count, restless, ceiling]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-bats="">
      <canvas ref={roostRef} className={styles.roost} />
      <canvas ref={airRef} className={styles.air} />
    </div>
  );
}
