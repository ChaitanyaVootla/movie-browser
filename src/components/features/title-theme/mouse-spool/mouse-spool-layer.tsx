"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./mouse-spool.module.css";
import { parseMouseSpoolParams } from "./params";
import { runMouseSpool } from "./run-mouse-spool";

/**
 * A field mouse lives behind the letters. It looks out over them, comes out for crumbs, runs along their tops in bursts and
 * dead stops, sits up and eats, and goes down again head first. Click and a crumb falls there; hold still and it comes to
 * smell at you. With reduced motion it sits on the title with a crumb in its paws.
 */
export default function MouseSpoolLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLCanvasElement>(null);
  const { size, hairs, first } = parseMouseSpoolParams(params);
  useEffect(() => {
    if (!layer.current || !stage.current || !room.current) return;
    return runMouseSpool({ layer: layer.current, stage: stage.current, room: room.current, params: { size, hairs, first } });
  }, [size, hairs, first]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-mouse-spool="">
      <canvas ref={stage} className={styles.stage} />
      <canvas ref={room} className={styles.room} />
    </div>
  );
}
