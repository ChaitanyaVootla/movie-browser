"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseWitchCandlesParams } from "./params";
import { runWitchCandles } from "./run-witch-candles";
import styles from "./witch-candles.module.css";

/**
 * The Vampire Diaries. Bonnie's candles on a broken grave slab, fog round their feet. Two burn;
 * the others light themselves as the pointer comes near. A click makes them leap, go out all at
 * once, and come back one by one while pillow feathers float up. With reduced motion all five burn.
 */
export default function WitchCandlesLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const candles = useRef<HTMLCanvasElement>(null);
  const { size, feathers, draught } = parseWitchCandlesParams(params);
  useEffect(() => {
    if (!layer.current || !candles.current) return;
    return runWitchCandles({ layer: layer.current, candles: candles.current, params: { size, feathers, draught } });
  }, [size, feathers, draught]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-witch-candles="">
      <canvas ref={candles} className={styles.candles} />
    </div>
  );
}
