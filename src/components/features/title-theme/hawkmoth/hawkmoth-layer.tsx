"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseHawkmothParams } from "./params";
import { runHawkmoth } from "./run-hawkmoth";
import styles from "./hawkmoth.module.css";

/**
 * The Silence of the Lambs: a death's-head hawkmoth resting on a letter of
 * the logo, its wings opening and folding slowly. The pointer coming close
 * makes it shiver, lift and settle on another letter; a click calls it to
 * the letter nearest the click (`run-hawkmoth.ts`). Loaded with next/dynamic
 * (ssr: false). With reduced motion it rests with its wings half open.
 */
export default function HawkmothLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const mothRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, perch, restless } = parseHawkmothParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const moth = mothRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !moth || !hero) return;
    // Development only: ?hawkmoth=off leaves it out (the cost check's baseline); ?hawkmothSeed=N replays.
    const q = devQuery();
    if (q?.get("hawkmoth") === "off") return;
    const seed = q?.get("hawkmothSeed");
    return runHawkmoth({
      layer,
      section: hero.section,
      article: hero.article,
      moth,
      params: { size, perch, restless },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, perch, restless]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-hawkmoth="">
      <canvas ref={mothRef} className={styles.moth} />
    </div>
  );
}
