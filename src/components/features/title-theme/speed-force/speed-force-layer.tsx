"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSpeedForceParams } from "./params";
import { runSpeedForce } from "./run-speed-force";
import styles from "./speed-force.module.css";

/**
 * The Flash. The way he last ran still hangs in the air: gold and red light from behind
 * the title up to the bolt at his ear, with arcs that crawl over the letters. Arcs reach
 * for the pointer. A click, and once by itself: he runs. In from the left, twice round
 * the title and away along the light into the picture.
 */
export default function SpeedForceLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { rest, glow, auto } = parseSpeedForceParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runSpeedForce({ layer: layer.current, canvas: canvas.current, params: { rest, glow, auto } });
  }, [rest, glow, auto]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-speed-force="">
      <canvas ref={canvas} className={styles.light} />
    </div>
  );
}
