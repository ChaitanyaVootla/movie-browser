"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./locket.module.css";
import { parseLocketParams } from "./params";
import { runLocket } from "./run-locket";

/**
 * Deathly Hallows: Part 1. The locket hanging by its chain from the last letter: heavy,
 * eight-sided, tarnished gold, a snake of green stones on its lid. It has a heartbeat. It
 * leans away from the pointer. A click makes it strain open a crack: black smoke boils out,
 * is dragged back in, and it snaps shut.
 */
export default function LocketLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const metal = useRef<HTMLCanvasElement>(null);
  const smoke = useRef<HTMLCanvasElement>(null);
  const { size, pulse } = parseLocketParams(params);
  useEffect(() => {
    if (!layer.current || !body.current || !metal.current || !smoke.current) return;
    return runLocket({ layer: layer.current, body: body.current, metal: metal.current, smoke: smoke.current, params: { size, pulse } });
  }, [size, pulse]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-locket="">
      <div ref={body} className={styles.body}>
        <canvas ref={metal} className={styles.part} />
        <canvas ref={smoke} className={styles.part} />
      </div>
    </div>
  );
}
