"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseMarblesParams } from "./params";
import { runMarbles } from "./run-marbles";
import styles from "./marbles.module.css";

/**
 * Oppenheimer: the glass bowl of marbles standing on the logo, the tally of
 * uranium. A click or tap drops one more marble in; when the bowl is full they
 * spill over the lip and roll off along the letters. The pointer stirs them
 * (`run-marbles.ts`). Loaded with next/dynamic (ssr: false). With reduced
 * motion the bowl stands still.
 */
export default function MarblesLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, phoneX, drop, start } = parseMarblesParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const back = backRef.current;
    const live = liveRef.current;
    const front = frontRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !back || !live || !front || !hero) return;
    // Development only: ?marbles=off leaves it out (the cost check's baseline); ?marblesSeed=N replays.
    const q = devQuery();
    if (q?.get("marbles") === "off") return;
    const seed = q?.get("marblesSeed");
    return runMarbles({
      layer,
      section: hero.section,
      article: hero.article,
      back,
      live,
      front,
      params: { size, x, phoneX, drop, start },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, phoneX, drop, start]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-marbles="">
        <canvas ref={backRef} className={styles.canvas} />
        <canvas ref={liveRef} className={styles.canvas} />
        <canvas ref={frontRef} className={styles.canvas} />
      </div>
    </div>
  );
}
