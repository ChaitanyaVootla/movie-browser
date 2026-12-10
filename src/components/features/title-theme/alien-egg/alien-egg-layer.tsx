"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseAlienEggParams } from "./params";
import { runAlienEgg } from "./run-alien-egg";
import styles from "./alien-egg.module.css";

/**
 * Alien: an egg from the derelict's chamber, standing beside the logo in low
 * lit mist (two painted sheets that stir when it does). Its four lips part slowly as the pointer comes near and close
 * when it leaves; a click lights it from behind and the thing inside shifts
 * (`run-alien-egg.ts`). Loaded with next/dynamic (ssr: false). With reduced
 * motion it stands there with its lips just parted.
 */
export default function AlienEggLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const eggRef = useRef<HTMLCanvasElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, y, phoneX, mist } = parseAlienEggParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const egg = eggRef.current;
    const mistBack = backRef.current;
    const mistFront = frontRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !egg || !mistBack || !mistFront || !hero) return;
    // Development only: ?alienEgg=off leaves it out (the cost check's baseline); ?alienEggSeed=N replays.
    const q = devQuery();
    if (q?.get("alienEgg") === "off") return;
    const seed = q?.get("alienEggSeed");
    return runAlienEgg({
      layer,
      section: hero.section,
      article: hero.article,
      egg,
      mistBack,
      mistFront,
      params: { size, x, y, phoneX, mist },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, y, phoneX, mist]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-alien-egg="">
      <canvas ref={backRef} className={styles.mist} />
      <canvas ref={eggRef} className={styles.egg} />
      <canvas ref={frontRef} className={styles.mist} />
    </div>
  );
}
