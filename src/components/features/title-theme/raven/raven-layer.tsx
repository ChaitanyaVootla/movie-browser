"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseRavenParams } from "./params";
import { runRaven } from "./run-raven";
import styles from "./raven.module.css";

/**
 * Game of Thrones: the three-eyed raven, standing on a letter top of the logo.
 * Its head follows the pointer the way a bird's does (a quick turn, then a
 * hold); a click or tap sends it up and round to another letter
 * (`run-raven.ts`). Loaded with next/dynamic (ssr: false). With reduced motion
 * it simply stands there.
 */
export default function RavenLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const birdRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, perch, restless } = parseRavenParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const bird = birdRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !bird || !hero) return;
    // Development only: ?raven=off leaves it out (the cost check's baseline); ?ravenSeed=N replays.
    const q = devQuery();
    if (q?.get("raven") === "off") return;
    const seed = q?.get("ravenSeed");
    return runRaven({
      layer,
      section: hero.section,
      article: hero.article,
      bird,
      params: { size, perch, restless },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, perch, restless]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-raven="">
      <canvas ref={birdRef} className={styles.bird} />
    </div>
  );
}
