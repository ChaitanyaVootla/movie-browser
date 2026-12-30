"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./arrow.module.css";
import { parseArrowParams } from "./params";
import { runArrow } from "./run-arrow";

/**
 * The Hunger Games. A hunting arrow buried in the title, its tail still quivering: ash,
 * barred feathers, sinew. A pointer brushing it sets it humming; a click and another
 * thuds in beside it, and the shock shakes the old one out. Now and then, far off among
 * the trees, a silver parachute comes down. Still with reduced motion.
 */
export default function ArrowLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const stuck = useRef<HTMLCanvasElement>(null);
  const one = useRef<HTMLCanvasElement>(null);
  const two = useRef<HTMLCanvasElement>(null);
  const three = useRef<HTMLCanvasElement>(null);
  const chute = useRef<HTMLCanvasElement>(null);
  const { size, gift } = parseArrowParams(params);
  useEffect(() => {
    if (!layer.current || !stuck.current || !one.current || !two.current || !three.current || !chute.current) return;
    return runArrow({ layer: layer.current, stuck: stuck.current, loose: [one.current, two.current, three.current], chute: chute.current, params: { size, gift } });
  }, [size, gift]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-arrow="">
      <canvas ref={chute} className={styles.chute} />
      <canvas ref={stuck} className={styles.stuck} />
      <canvas ref={one} className={styles.loose} />
      <canvas ref={two} className={styles.loose} />
      <canvas ref={three} className={styles.loose} />
    </div>
  );
}
