"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import styles from "./cowboy-hat.module.css";
import { parseHatParams } from "./params";
import { runHat } from "./run-cowboy-hat";

/**
 * Toy Story: an old brown cowboy hat hooked on a corner of the logo. The
 * pointer's wind swings it and lifts it on its hook; a click or tap tosses it
 * head over heels to another corner (`run-cowboy-hat.ts`). Loaded with
 * next/dynamic (ssr: false). With reduced motion it hangs still.
 */
export default function CowboyHatLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const hatRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, start, wind, drop } = parseHatParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = hatRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !canvas || !hero) return;
    // Development only: ?cowboy-hat=off leaves it out (the cost check's baseline).
    const q = devQuery();
    if (q?.get("cowboy-hat") === "off") return;
    return runHat({
      layer,
      section: hero.section,
      article: hero.article,
      canvas,
      params: { size, start, wind, drop },
      reducedMotion: prefersReducedMotion(),
    });
  }, [size, start, wind, drop]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-cowboy-hat="">
        <canvas ref={hatRef} className={styles.hat} />
      </div>
    </div>
  );
}
