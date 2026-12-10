"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseWheatParams } from "./params";
import { runWheat } from "./run-wheat";
import styles from "./wheat.module.css";

/**
 * Gladiator: the near edge of the still's wheat field, carried under the title.
 * Wind moves through it in slow travelling waves; the visitor's pointer is
 * Maximus' hand brushing the heads (they bend with it and spring back in a
 * wake), a click or tap is a gust spreading out in a ring, and the field leans
 * with the page when it scrolls (`run-wheat.ts`). It stands behind the title's
 * text, which stays fully legible (the stalks are dimmed behind every row).
 * Loaded with next/dynamic (ssr: false). With reduced motion it is one composed still.
 */
export default function WheatLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const underRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { stalks, height, reach, waveEvery, strength, dim } = parseWheatParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const front = frontRef.current;
    const under = underRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !front || !under || !hero) return;
    // Development only: ?wheat=off leaves it out (the cost check's baseline);
    // ?wheatSeed=N replays one field and its waves.
    const q = devQuery();
    if (q?.get("wheat") === "off") return;
    const seed = q?.get("wheatSeed");
    return runWheat({
      layer,
      section: hero.section,
      article: hero.article,
      front,
      under,
      params: { stalks, height, reach, waveEvery, strength, dim },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [stalks, height, reach, waveEvery, strength, dim]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-wheat="">
      <canvas ref={underRef} className={styles.canvas} />
      <canvas ref={frontRef} className={styles.canvas} />
    </div>
  );
}
