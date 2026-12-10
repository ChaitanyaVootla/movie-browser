"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseIdolParams } from "./params";
import { runIdol } from "./run-idol";
import styles from "./idol.module.css";

/**
 * Raiders of the Lost Ark: our own golden idol on its stone pedestal beside
 * the logo. The pointer is a torch on its gold; a click or tap lifts it, the
 * plate it sat on sinks a finger's width and dust comes down from the roof;
 * a few seconds later (or on the next click) it is set back (`run-idol.ts`).
 * Loaded with next/dynamic (ssr: false). With reduced motion it sits still.
 */
export default function IdolLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const plateRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const idolRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, gap, rise, phoneX, phoneY, dust } = parseIdolParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const group = groupRef.current;
    const back = backRef.current;
    const plate = plateRef.current;
    const front = frontRef.current;
    const idol = idolRef.current;
    const dustCanvas = dustRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !group || !back || !plate || !front || !idol || !dustCanvas || !hero) return;
    // Development only: ?idol=off leaves it out (the cost check's baseline); ?idolSeed=N replays.
    const q = devQuery();
    if (q?.get("idol") === "off") return;
    const seed = q?.get("idolSeed");
    return runIdol({
      layer,
      section: hero.section,
      article: hero.article,
      group,
      back,
      plate,
      front,
      idol,
      dust: dustCanvas,
      params: { size, gap, rise, phoneX, phoneY, dust },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, gap, rise, phoneX, phoneY, dust]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-idol="">
        <div ref={groupRef} className={styles.group}>
          <canvas ref={backRef} className={styles.canvas} />
          <canvas ref={plateRef} className={styles.canvas} />
          <canvas ref={frontRef} className={styles.canvas} />
          <canvas ref={idolRef} className={`${styles.canvas} ${styles.idol}`} />
        </div>
        <canvas ref={dustRef} className={styles.canvas} />
      </div>
    </div>
  );
}
