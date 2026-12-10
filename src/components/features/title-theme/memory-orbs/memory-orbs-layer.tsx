"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseOrbsParams } from "./params";
import { runMemoryOrbs } from "./run-memory-orbs";
import styles from "./memory-orbs.module.css";

/**
 * Inside Out: memory orbs, glass balls lit from inside in the colour of the
 * emotion that made them, resting on the top edges of the title's letters.
 * Now and then one rolls to the next dip and rocks to rest; the pointer
 * nudges them, a resting pointer turns one blue (Sadness's touch), a click or
 * tap drops in a new one, scrolling rolls them all (`run-memory-orbs.ts`).
 * With reduced motion they rest still on the letters.
 */
export default function MemoryOrbsLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const { count, phoneCount, size, every } = parseOrbsParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !hero) return;
    // Development only: ?orbs=off leaves them out (the cost baseline); ?orbsSeed=N replays a run.
    const q = devQuery();
    if (q?.get("orbs") === "off") return;
    const seed = q?.get("orbsSeed");
    return runMemoryOrbs({
      layer,
      section: hero.section,
      article: hero.article,
      params: { count, phoneCount, size, every },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
      classes: styles,
    });
  }, [count, phoneCount, size, every]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-memory-orbs="" />;
}
