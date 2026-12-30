"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./live-cables.module.css";
import { parseLiveCablesParams } from "./params";
import { runLiveCables } from "./run-live-cables";

/**
 * Iron Man 2: torn power cables hang out of the dark round the title, still live. They crackle and
 * twitch by themselves; drag an end and it arcs to whatever it comes near; click and a surge runs
 * down them. With reduced motion they hang still.
 */
export default function LiveCablesLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, gap } = parseLiveCablesParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runLiveCables(layer.current, canvas.current, { size, gap });
  }, [size, gap]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-live-cables="">
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
