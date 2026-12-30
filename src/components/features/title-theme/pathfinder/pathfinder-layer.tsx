"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePathfinderParams } from "./params";
import styles from "./pathfinder.module.css";
import { runPathfinder } from "./run-pathfinder";

/**
 * The Martian. The old lander Watney digs out, half buried again beside the title,
 * its two-eyed camera awake on the mast. It glances round in short servo runs,
 * turns to watch the pointer, and answers a click: it swings to one of two
 * hand-lettered cards (YES, NO) and nods or shakes its head. Low dust blows past.
 * With reduced motion it looks toward the title, still.
 */
export default function PathfinderLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLCanvasElement>(null);
  const sand = useRef<HTMLCanvasElement>(null);
  const wisp = useRef<HTMLCanvasElement>(null);
  const { size, glance } = parsePathfinderParams(params);
  useEffect(() => {
    if (!layer.current || !ground.current || !body.current || !head.current || !sand.current || !wisp.current) return;
    return runPathfinder({ layer: layer.current, ground: ground.current, body: body.current, head: head.current, sand: sand.current, wisp: wisp.current, params: { size, glance } });
  }, [size, glance]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-pathfinder="">
      <canvas ref={ground} className={styles.part} />
      <canvas ref={body} className={styles.part} />
      <canvas ref={head} className={styles.head} />
      <canvas ref={sand} className={styles.part} />
      <canvas ref={wisp} className={styles.wisp} />
    </div>
  );
}
