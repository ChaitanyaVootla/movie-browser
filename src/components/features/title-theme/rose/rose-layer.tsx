"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseRoseParams } from "./params";
import { runRose } from "./run-rose";
import styles from "./rose.module.css";

/**
 * Beauty and the Beast: the enchanted rose under its glass bell, beside the
 * logo. A petal lets go now and then and sways down to the plinth; a click
 * drops one; the room's reflections slide on the glass as the pointer moves
 * (`run-rose.ts`). Loaded with next/dynamic (ssr: false). With reduced motion
 * it is one still: a petal in the air, one on the plinth.
 */
export default function RoseLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const glassRef = useRef<HTMLCanvasElement>(null);
  const shineRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, y, phoneX, fall } = parseRoseParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const stack = stackRef.current;
    const back = backRef.current;
    const live = liveRef.current;
    const glass = glassRef.current;
    const shine = shineRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !stack || !back || !live || !glass || !shine || !hero) return;
    // Development only: ?rose=off leaves it out (the cost check's baseline); ?roseSeed=N replays.
    const q = devQuery();
    if (q?.get("rose") === "off") return;
    const seed = q?.get("roseSeed");
    return runRose({
      layer,
      section: hero.section,
      article: hero.article,
      stack,
      back,
      live,
      glass,
      shine,
      params: { size, x, y, phoneX, fall },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, y, phoneX, fall]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-rose="">
      <div ref={stackRef} className={styles.stack}>
        <i className={styles.glow} />
        <canvas ref={backRef} />
        <canvas ref={liveRef} />
        <canvas ref={glassRef} />
        <canvas ref={shineRef} className={styles.shine} />
      </div>
    </div>
  );
}
