"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseMjolnirParams } from "./params";
import { runMjolnir } from "./run-mjolnir";
import styles from "./mjolnir.module.css";

/**
 * Thor: Mjolnir, set down on the title. It stands on a letter near the logo's
 * right end and does nothing (that stillness is the character) but for a
 * thread of light over its head now and then. It cannot be lifted: a press and
 * drag only makes it tip and spark. A click or tap on empty hero space calls
 * it there and back, and it lands on the letter with weight
 * (`run-mjolnir.ts`). Loaded with next/dynamic (ssr: false). Under reduced
 * motion it stands still with the light caught on it.
 */
export default function MjolnirLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const hammerRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const strapRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const streakRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, boltMin, boltMax, cooldown, perch } = parseMjolnirParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const hammer = hammerRef.current;
    const fx = fxRef.current;
    const strap = strapRef.current;
    const light = lightRef.current;
    const shadow = shadowRef.current;
    const streak = streakRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !hammer || !fx || !strap || !light || !shadow || !streak || !hero) return;
    // Development only: ?mjolnir=off leaves it out (the cost check's baseline); ?mjolnirSeed=N replays.
    const q = devQuery();
    if (q?.get("mjolnir") === "off") return;
    const seed = q?.get("mjolnirSeed");
    return runMjolnir({
      layer,
      section: hero.section,
      article: hero.article,
      hammer,
      fx,
      strap,
      light,
      shadow,
      streak,
      params: { size, boltMin, boltMax, cooldown, perch },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, boltMin, boltMax, cooldown, perch]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-mjolnir="">
      <canvas ref={lightRef} className={styles.part} />
      <div ref={shadowRef} className={styles.shadow} />
      <div ref={streakRef} className={styles.streak} />
      <canvas ref={strapRef} className={styles.part} />
      <canvas ref={hammerRef} className={styles.part} />
      <canvas ref={fxRef} className={styles.part} />
    </div>
  );
}
