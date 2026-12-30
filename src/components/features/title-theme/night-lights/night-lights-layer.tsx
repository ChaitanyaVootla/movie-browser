"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./night-lights.module.css";
import { parseNightLightsParams } from "./params";
import { runNightLights } from "./run-night-lights";

/**
 * The still's black lake runs on under the title, and small dishes of beeswax with one flame each drift on it and
 * light the gold letters from below. A breath of wind takes a flame, a neighbour gives it back. A hand stirs the
 * water or lifts a lamp; a click lets a drop fall that becomes one more. One still with reduced motion.
 * In development `?nightLights=off` hides it and `?lampSeed=3` fixes the evening.
 */
export default function NightLightsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  const gold = useRef<HTMLCanvasElement>(null);
  const { size, swell, every } = parseNightLightsParams(params);
  useEffect(() => {
    if (!layer.current || !water.current || !gold.current || devQuery()?.get("nightLights") === "off") return;
    return runNightLights(layer.current, water.current, gold.current, { size, swell, every });
  }, [size, swell, every]);
  return (
    <>
      <div ref={layer} aria-hidden="true" className={styles.lake} data-night-lights="">
        <canvas ref={water} className={styles.canvas} />
      </div>
      <div aria-hidden="true" className={styles.gold}>
        <canvas ref={gold} className={styles.canvas} />
      </div>
    </>
  );
}
