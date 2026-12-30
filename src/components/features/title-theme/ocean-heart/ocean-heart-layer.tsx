"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./ocean-heart.module.css";
import { parseOceanHeartParams } from "./params";
import { runOceanHeart } from "./run-ocean-heart";

/**
 * Titanic. The Heart of the Ocean hangs by its chain from the end of the title's gilt
 * line, over black water: a deep blue heart-cut stone in a ring of small old diamonds.
 * A passing pointer sets it swinging and turning; a click and it slips off the hook,
 * falls into the sea and sinks, and later hangs there again. Still with reduced motion.
 */
export default function OceanHeartLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const gem = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const { size, draft } = parseOceanHeartParams(params);
  useEffect(() => {
    if (!layer.current || !still.current || !back.current || !gem.current || !front.current) return;
    return runOceanHeart({ layer: layer.current, still: still.current, back: back.current, gem: gem.current, front: front.current, params: { size, draft } });
  }, [size, draft]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-ocean-heart="">
      <canvas ref={still} className={styles.part} />
      <canvas ref={back} className={styles.part} />
      <canvas ref={gem} className={styles.gem} />
      <canvas ref={front} className={styles.part} />
    </div>
  );
}
