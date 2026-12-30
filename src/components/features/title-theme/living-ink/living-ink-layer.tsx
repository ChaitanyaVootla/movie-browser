"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./living-ink.module.css";
import { parseInkParams } from "./params";
import { runLivingInk } from "./run-living-ink";

/**
 * Wednesday. Black ink with a will of its own stands in the white letters: it climbs them against its
 * own weight, hangs from the serifs, reaches for the pointer and can be drawn through the air like a pen
 * stroke. A struck letter rings and throws its ink; the third time all of it leaves to write a flourish.
 */
export default function LivingInkLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const { depth, every, storm } = parseInkParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current || !glow.current) return;
    return runLivingInk({ layer: layer.current, canvas: canvas.current, glow: glow.current, params: { depth, every, storm } });
  }, [depth, every, storm]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-living-ink="">
      <div ref={glow} className={styles.glow} />
      <canvas ref={canvas} className={styles.ink} />
    </div>
  );
}
