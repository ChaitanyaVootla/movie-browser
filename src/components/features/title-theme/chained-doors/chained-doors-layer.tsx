"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./chained-doors.module.css";
import { parseChainedDoorsParams } from "./params";
import { runChainedDoors } from "./run-chained-doors";

/**
 * The Walking Dead. Two dented hospital doors in their steel frame, chained by the
 * handles, the warning slapped across them in black paint, flies on the cream. Now and
 * then something walks into them from the inside. A pointer: it notices, a pale shape
 * passes the gap and the gap widens. A click: two throws of a shoulder, the chain snaps
 * tight, grey fingers work through and round the edges, and withdraw.
 */
export default function ChainedDoorsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const stand = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const doors = useRef<HTMLCanvasElement>(null);
  const grass = useRef<HTMLCanvasElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const { size, nudge, flies } = parseChainedDoorsParams(params);
  useEffect(() => {
    if (!layer.current || !stand.current || !shade.current || !doors.current || !grass.current || !air.current) return;
    return runChainedDoors({ layer: layer.current, stand: stand.current, shade: shade.current, doors: doors.current, grass: grass.current, air: air.current, params: { size, nudge, flies } });
  }, [size, nudge, flies]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-chained-doors="">
      <div ref={stand} className={styles.stand}>
        <div ref={shade} className={styles.shade} />
        <canvas ref={doors} className={styles.doors} />
      </div>
      <canvas ref={grass} className={styles.grass} />
      <canvas ref={air} className={styles.air} />
    </div>
  );
}
