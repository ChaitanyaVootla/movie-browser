"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseWebParams } from "./params";
import { runWeb } from "./run-web";
import styles from "./web.module.css";

/**
 * Spider-Man: Homecoming: web strands strung from the logo's letters up to the
 * hero's top-left edges, as if he had tied the title up. They hang in shallow
 * curves and breathe; now and then one shivers. The pointer catches a strand
 * and stretches it until it slips off and rings, shaking its neighbours; a
 * click or tap on empty hero space shoots a new line that sticks there and
 * swings its free end to the nearest letter; scrolling away pulls them taut
 * until they let go (`run-web.ts`). Loaded with next/dynamic (ssr: false).
 * With reduced motion it is one still: the strands at rest.
 */
export default function WebLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { strands, sag, width, shiverEvery, faceX, faceY, faceR } = parseWebParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !canvas || !hero) return;
    // Development only: ?web=off leaves it out (the cost check's baseline); ?webSeed=N replays a run.
    const q = devQuery();
    if (q?.get("web") === "off") return;
    const seed = q?.get("webSeed");
    return runWeb({
      layer,
      section: hero.section,
      article: hero.article,
      canvas,
      params: { strands, sag, width, shiverEvery, faceX, faceY, faceR },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [strands, sag, width, shiverEvery, faceX, faceY, faceR]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-web="">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
