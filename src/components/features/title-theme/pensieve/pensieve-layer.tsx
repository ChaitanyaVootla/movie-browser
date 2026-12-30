"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePensieveParams } from "./params";
import styles from "./pensieve.module.css";
import { runPensieve } from "./run-pensieve";

/**
 * Half-Blood Prince. The Pensieve hanging in the dark: a shallow basin cut from one stone,
 * worn signs round its lip, lit from inside by the silver memory it holds. The pointer stirs
 * it. A click lets a drop fall in: it blooms like ink, dark and slow, a room almost forms
 * in it, and it thins out again.
 * Above, a cloud like ink in water sinks slowly across the light of the still.
 */
export default function PensieveLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const cloud = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const basin = useRef<HTMLCanvasElement>(null);
  const pool = useRef<HTMLCanvasElement>(null);
  const drop = useRef<HTMLCanvasElement>(null);
  const { size, drift } = parsePensieveParams(params);
  useEffect(() => {
    if (!layer.current || !cloud.current || !body.current || !glow.current || !basin.current || !pool.current || !drop.current) return;
    return runPensieve({ layer: layer.current, cloud: cloud.current, body: body.current, glow: glow.current, basin: basin.current, pool: pool.current, drop: drop.current, params: { size, drift } });
  }, [size, drift]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-pensieve="">
      <canvas ref={cloud} className={styles.part} />
      <div ref={glow} className={styles.glow} />
      <div ref={body} className={styles.body}>
        <canvas ref={basin} className={styles.part} />
        <canvas ref={pool} className={styles.part} />
      </div>
      <canvas ref={drop} className={styles.drop} />
    </div>
  );
}
