"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parsePaintCanParams } from "./params";
import { DROP_COUNT, runPaintCan } from "./run-paint-can";
import styles from "./paint-can.module.css";

/**
 * Home Alone. Kevin's trap hangs in the hero: a dented one-gallon paint can on a
 * hemp rope from above the top edge, red paint run down its side, swaying a
 * little and coming to rest. Brushing it with the pointer (or scrolling) sets it
 * swaying; a click or tap on it lets it go for one big swing, and a slop of paint
 * leaves the rim at the top of it (`run-paint-can.ts`). It never reaches the
 * face in the picture and only brushes the logo. Loaded with next/dynamic
 * (ssr: false). With reduced motion it is one still, hanging a touch off plumb.
 */
export default function PaintCanLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const swingRef = useRef<HTMLDivElement>(null);
  const hangRef = useRef<HTMLDivElement>(null);
  const ropeRef = useRef<HTMLCanvasElement>(null);
  const canRef = useRef<HTMLCanvasElement>(null);
  const dropsRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, swing, period, faceX, faceY, faceR } = parsePaintCanParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const swingEl = swingRef.current;
    const hang = hangRef.current;
    const rope = ropeRef.current;
    const can = canRef.current;
    const dropBox = dropsRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !swingEl || !hang || !rope || !can || !dropBox || !hero) return;
    // Development only: ?paintCan=off leaves it out (the cost check's baseline);
    // ?paintCanSeed=N replays one sequence of draughts.
    const q = devQuery();
    if (q?.get("paintCan") === "off") return;
    const seed = q?.get("paintCanSeed");
    return runPaintCan({
      layer,
      section: hero.section,
      article: hero.article,
      swing: swingEl,
      hang,
      rope,
      can,
      drops: Array.from(dropBox.children) as HTMLElement[],
      params: { size, swing, period, faceX, faceY, faceR },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, swing, period, faceX, faceY, faceR]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-paint-can="">
      <div ref={swingRef} className={styles.swing}>
        <canvas ref={ropeRef} className={styles.part} />
        <div ref={hangRef} className={styles.hang}>
          <canvas ref={canRef} className={styles.part} />
        </div>
      </div>
      <div ref={dropsRef}>
        {Array.from({ length: DROP_COUNT }, (_, i) => (
          <div key={i} className={styles.drop} />
        ))}
      </div>
    </div>
  );
}
