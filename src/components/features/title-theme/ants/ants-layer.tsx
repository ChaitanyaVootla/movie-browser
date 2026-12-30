"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./ants.module.css";
import { parseAntsParams } from "./params";
import { runAnts } from "./run-ants";

/**
 * Ant-Man (2015). A file of black ants: up the side of the title, over the letters and up
 * a root into the dark, two of them hauling a sugar cube. They walk a while and rest a while;
 * two that meet touch antennae. A hand near them: they scatter, feel about, find the trail again
 * (the winged one takes off). A click puts down another: three come, lift it and run it home.
 * Scrolling makes them hold still. With reduced motion the trail stands still.
 */
export default function AntsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const ants = useRef<HTMLCanvasElement>(null);
  const { size, crowd } = parseAntsParams(params);
  useEffect(() => {
    if (!layer.current || !ground.current || !ants.current) return;
    return runAnts({ layer: layer.current, ground: ground.current, ants: ants.current, params: { size, crowd } });
  }, [size, crowd]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-ants="">
      <canvas ref={ground} className={styles.sheet} />
      <canvas ref={ants} className={styles.sheet} />
    </div>
  );
}
