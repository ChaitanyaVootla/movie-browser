"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./devil-wings.module.css";
import { parseWingParams } from "./params";
import { runWings } from "./run-devil-wings";

const DOWN = [0, 1, 2, 3, 4, 5];

/**
 * Lucifer. Great wings folded behind the title: long bone-white quills that cross at
 * the foot, only the tips singed (our own plumage). A passing pointer ruffles the feathers it touches; a click
 * makes them open wide with real weight, hold, and fold again while a few curls of down
 * drift away. They stay dim behind the letters and the text. With reduced motion they are folded and still.
 */
export default function DevilWingsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLCanvasElement>(null);
  const right = useRef<HTMLCanvasElement>(null);
  const down = useRef<(HTMLCanvasElement | null)[]>([]);
  const { size, shrug } = parseWingParams(params);
  useEffect(() => {
    if (!layer.current || !dim.current || !left.current || !right.current) return;
    return runWings({ layer: layer.current, dim: dim.current, wings: [left.current, right.current], down: down.current.filter((d): d is HTMLCanvasElement => d !== null), params: { size, shrug } });
  }, [size, shrug]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-devil-wings="">
      <div ref={dim} className={styles.wings}>
        <canvas ref={left} className={styles.wing} />
        <canvas ref={right} className={styles.wing} />
      </div>
      {DOWN.map((i) => (
        <canvas key={i} className={styles.down} ref={(el) => { down.current[i] = el; }} />
      ))}
    </div>
  );
}
