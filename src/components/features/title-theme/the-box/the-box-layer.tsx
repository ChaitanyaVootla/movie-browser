"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseBoxParams } from "./params";
import { runTheBox } from "./run-the-box";
import styles from "./the-box.module.css";

/**
 * Se7en. The box from the last scene, taped, stained at one corner, standing in
 * the rain that never stops: drops land on the lid and soak in. When the pointer
 * comes near, something inside settles. A click runs a blade down the tape; one
 * flap lifts on black, waits, and falls. It never shows anything.
 */
export default function TheBoxLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLCanvasElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);
  const splash = useRef<HTMLCanvasElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const { size, drops } = parseBoxParams(params);
  useEffect(() => {
    if (!layer.current || !box.current || !floor.current || !splash.current || !drop.current) return;
    return runTheBox({ layer: layer.current, box: box.current, floor: floor.current, splash: splash.current, drop: drop.current, params: { size, drops } });
  }, [size, drops]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-the-box="">
      <canvas ref={floor} className={styles.part} />
      <canvas ref={box} className={styles.box} />
      <canvas ref={splash} className={styles.part} />
      <div ref={drop} className={styles.drop} />
    </div>
  );
}
