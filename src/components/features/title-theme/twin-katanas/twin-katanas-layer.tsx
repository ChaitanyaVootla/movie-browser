"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTwinKatanasParams } from "./params";
import { runTwinKatanas } from "./run-twin-katanas";
import styles from "./twin-katanas.module.css";

/**
 * Deadpool 2: bullet time. Shots from the dark windows hang in the air round the title; click one, or drag a line through it,
 * and a sword leaves his back and cuts it along that very line. One cut too many and a letter of the title is sliced as well,
 * slides, and is taped back on crooked. With reduced motion it is one held moment.
 */
export default function TwinKatanasLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const letters = useRef<HTMLCanvasElement>(null);
  const { first, size } = parseTwinKatanasParams(params);
  useEffect(() => {
    if (!layer.current || !air.current || !letters.current) return;
    return runTwinKatanas({ layer: layer.current, air: air.current, letters: letters.current, params: { first, size } });
  }, [first, size]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-twin-katanas="">
      <canvas ref={letters} className={styles.letters} />
      <canvas ref={air} className={styles.air} />
    </div>
  );
}
