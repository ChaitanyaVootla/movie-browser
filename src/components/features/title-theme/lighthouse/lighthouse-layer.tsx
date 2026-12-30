"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./lighthouse.module.css";
import { parseLighthouseParams } from "./params";
import { runLighthouse } from "./run-lighthouse";

/**
 * Shutter Island. The lighthouse on its rock in the hurricane: a dark wet tower,
 * one small lit lantern, a beam that turns slowly and lights the rain it passes
 * through. The beam is drawn to the pointer; a click and the light fails, black,
 * then it stutters back on; scrolling breaks a sea on the rock. Lightning shows
 * the sky behind it now and then. With reduced motion the beam stands still.
 */
export default function LighthouseLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const tower = useRef<HTMLCanvasElement>(null);
  const black = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const { size, turn, reach } = parseLighthouseParams(params);
  useEffect(() => {
    if (!layer.current || !sky.current || !tower.current || !black.current || !light.current) return;
    return runLighthouse({ layer: layer.current, sky: sky.current, tower: tower.current, black: black.current, light: light.current, params: { size, turn, reach } });
  }, [size, turn, reach]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-lighthouse="">
      <canvas ref={sky} className={styles.fade} />
      <canvas ref={tower} className={styles.tower} />
      <div ref={black} className={styles.black} />
      <canvas ref={light} className={styles.part} />
    </div>
  );
}
