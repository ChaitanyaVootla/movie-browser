"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./era-tv.module.css";
import { parseEraTvParams } from "./params";
import { runEraTv } from "./run-era-tv";

/**
 * WandaVision. An old television beside the title that will not stay in one decade: a walnut
 * console, a teak lowboy, an orange plastic shell, a black box on a trolley, with our own test
 * cards and silhouettes on the tube. Near it the picture tears and a red hexagon shows through.
 * Click and a torn red line runs down it, leaving the next decade above. With reduced motion it
 * is the first set, with a still on it.
 */
export default function EraTvLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLCanvasElement>(null);
  const halo = useRef<HTMLCanvasElement>(null);
  const set = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const { size, era, every } = parseEraTvParams(params);
  useEffect(() => {
    if (!layer.current || !wall.current || !halo.current || !set.current || !glass.current) return;
    return runEraTv({ layer: layer.current, wall: wall.current, halo: halo.current, set: set.current, glass: glass.current, params: { size, era, every } });
  }, [size, era, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-era-tv="">
      <canvas ref={halo} className={styles.part} />
      <canvas ref={wall} className={styles.part} />
      <canvas ref={set} className={styles.part} />
      <canvas ref={glass} className={styles.part} />
    </div>
  );
}
