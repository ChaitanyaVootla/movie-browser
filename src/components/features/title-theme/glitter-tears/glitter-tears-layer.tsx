"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./glitter-tears.module.css";
import { parseGlitterTearsParams } from "./params";
import { runGlitterTears } from "./run-glitter-tears";

/**
 * Euphoria. The show's make-up on its own name: violet and silver glitter heaped on the letter
 * tops, running down the strokes like tears and hanging under them. The pointer is the light
 * and wipes what it crosses; a click lifts the glitter off in a slow burst and it comes down
 * again. With reduced motion it lies there, lit from her side.
 */
export default function GlitterTearsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const glitter = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const { size, tears, every } = parseGlitterTearsParams(params);
  useEffect(() => {
    if (!layer.current || !glitter.current || !near.current || !far.current) return;
    return runGlitterTears({ layer: layer.current, glitter: glitter.current, haze: [near.current, far.current], params: { size, tears, every } });
  }, [size, tears, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-glitter-tears="">
      <canvas ref={near} className={styles.haze} />
      <canvas ref={far} className={styles.haze} />
      <canvas ref={glitter} className={styles.glitter} />
    </div>
  );
}
