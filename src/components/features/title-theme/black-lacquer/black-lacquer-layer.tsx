"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./black-lacquer.module.css";
import { parseBlackLacquerParams } from "./params";
import { runBlackLacquer } from "./run-black-lacquer";

/**
 * Kill Bill: Vol. 1: the hero is one flat yellow, and thick wet black lacquer has been poured over its
 * left two thirds. A quick stroke cuts it open like a razor, a slow one only shoves it aside; then it
 * flows shut again like honey. With reduced motion it lies still, with one cut in it.
 */
export default function BlackLacquerLayer({ params }: { params?: SkinParams }) {
  const pool = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const { first, again } = parseBlackLacquerParams(params);
  useEffect(() => {
    if (!pool.current || !sign.current) return;
    return runBlackLacquer(pool.current, sign.current, styles.canvas, { first, again });
  }, [first, again]);
  return (
    <>
      <div ref={pool} aria-hidden="true" className={styles.pool} data-black-lacquer="" />
      <div ref={sign} aria-hidden="true" className={styles.sign} />
    </>
  );
}
