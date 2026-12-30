"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./breath-glass.module.css";
import { parseBreathGlassParams } from "./params";
import { runBreathGlass } from "./run-breath-glass";

/**
 * Arrival: we stand close behind a big cold window pane and look out into the fog. The pane mists over
 * from breath and draws back; a finger wipes it clear, water gathers and runs, and what was drawn comes
 * back out of the next breath. The title is painted on the glass. With reduced motion the pane is still.
 */
export default function BreathGlassLayer({ params }: { params?: SkinParams }) {
  const pane = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const { breaths, memory } = parseBreathGlassParams(params);
  useEffect(() => {
    if (!pane.current || !sign.current) return;
    return runBreathGlass(pane.current, sign.current, styles.canvas, { breaths, memory });
  }, [breaths, memory]);
  return (
    <>
      <div ref={pane} aria-hidden="true" className={styles.pane} data-breath-glass="" />
      <div ref={sign} aria-hidden="true" className={styles.sign} />
    </>
  );
}
