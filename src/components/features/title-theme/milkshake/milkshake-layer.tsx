"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./milkshake.module.css";
import { parseMilkshakeParams } from "./params";
import { runMilkshake } from "./run-milkshake";

/**
 * Riverdale. A strawberry shake on the diner's counter: fluted glass, whipped cream, a
 * cherry, two straws, a wet ring; lit red and blue by neon out of frame that buzzes and
 * drops out. The pointer turns the straws; a click drinks it, and the next one comes.
 * With reduced motion it stands there, full, under both tubes.
 */
export default function MilkshakeLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLCanvasElement>(null);
  const red = useRef<HTMLCanvasElement>(null);
  const blue = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const { size, neon } = parseMilkshakeParams(params);
  useEffect(() => {
    if (!layer.current || !counter.current || !red.current || !blue.current || !glass.current) return;
    return runMilkshake({ layer: layer.current, counter: counter.current, red: red.current, blue: blue.current, glass: glass.current, params: { size, neon } });
  }, [size, neon]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-milkshake="">
      <canvas ref={counter} className={styles.part} />
      <canvas ref={red} className={styles.neon} />
      <canvas ref={blue} className={styles.neon} />
      <canvas ref={glass} className={styles.part} />
    </div>
  );
}
