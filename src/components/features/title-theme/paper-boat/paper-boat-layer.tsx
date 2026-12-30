"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./paper-boat.module.css";
import { parsePaperBoatParams } from "./params";
import { runPaperBoat } from "./run-paper-boat";

/**
 * It. A night of rain, one far street lamp, and a plain paper boat on the water that runs under
 * the title. The water moves it: round the letters, through the eddies, till the paper is soaked
 * and comes apart into the page it was. A hand can stir the water, lift the boat, or call down
 * the next page, which folds itself. One still with reduced motion.
 */
export default function PaperBoatLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, current } = parsePaperBoatParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runPaperBoat(layer.current, canvas.current, { size, current });
  }, [size, current]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-paper-boat="">
      <canvas ref={canvas} className={styles.water} />
    </div>
  );
}
