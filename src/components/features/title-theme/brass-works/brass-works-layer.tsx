"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./brass-works.module.css";
import { runBrassWorks } from "./run-brass-works";

/**
 * Loki: a big old clock movement of our own, open and running, half hidden behind the letters. It beats,
 * runs down, stands and winds itself. Drag a wheel and all the others follow; turn the barrel to wind it;
 * click and the anchor is knocked out. With reduced motion it stands still.
 */
export default function BrassWorksLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runBrassWorks(layer.current, canvas.current, styles.letter);
  }, []);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-brass-works="">
      <canvas ref={canvas} className={styles.works} />
    </div>
  );
}
