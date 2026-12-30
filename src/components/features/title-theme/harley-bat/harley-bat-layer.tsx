"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./harley-bat.module.css";
import { parseHarleyBatParams } from "./params";
import { runHarleyBat } from "./run-harley-bat";

const SMOKE = [styles.smokeA, styles.smokeB, styles.smokeC];

/**
 * Suicide Squad. A wooden bat, taped, dented and written all over, leans on the last
 * letter in thin pink and green smoke. The pointer rolls it on its knob. A click winds
 * it up and swings it into the letter: the letter cracks, paint flies, and it bounces
 * off and falls back to lean. With reduced motion it only leans there.
 */
export default function HarleyBatLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, lean, floor, smoke } = parseHarleyBatParams(params);
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const [bat, air, crack] = ["bat", "air", "crack"].map((n) => el.querySelector<HTMLCanvasElement>(`[data-part="${n}"]`));
    if (!bat || !air || !crack) return;
    const sheets = [...el.querySelectorAll<HTMLCanvasElement>('[data-part="smoke"]')];
    return runHarleyBat({ layer: el, bat, air, crack, smoke: sheets, params: { size, lean, floor, smoke } });
  }, [size, lean, floor, smoke]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-harley-bat="">
      {SMOKE.map((drift) => (
        <canvas key={drift} data-part="smoke" className={`${styles.smoke} ${drift}`} />
      ))}
      <canvas data-part="crack" className={`${styles.part} ${styles.crack}`} />
      <canvas data-part="bat" className={styles.part} />
      <canvas data-part="air" className={styles.part} />
    </div>
  );
}
