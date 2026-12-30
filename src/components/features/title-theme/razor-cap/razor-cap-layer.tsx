"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseRazorCapParams } from "./params";
import styles from "./razor-cap.module.css";
import { runRazorCap } from "./run-razor-cap";

/**
 * Peaky Blinders. A grey herringbone flat cap hangs by its band on the title's
 * last letter; five razor blades are sewn along the peak and a glint runs down
 * them now and then. A pointer tips it; a click flicks it off: it spins across
 * the dark, the edge flashes, and it comes back and hooks on, shedding soot.
 */
export default function RazorCapLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const cap = useRef<HTMLCanvasElement>(null);
  const soot = useRef<HTMLCanvasElement>(null);
  const star = useRef<HTMLDivElement>(null);
  const { size, glint } = parseRazorCapParams(params);
  useEffect(() => {
    if (!layer.current || !shade.current || !cap.current || !soot.current || !star.current) return;
    return runRazorCap({ layer: layer.current, shade: shade.current, cap: cap.current, soot: soot.current, star: star.current, params: { size, glint } });
  }, [size, glint]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-razor-cap="">
      <div ref={shade} className={styles.shade} />
      <canvas ref={soot} className={styles.soot} />
      <canvas ref={cap} className={styles.cap} />
      <div ref={star} className={styles.star} />
    </div>
  );
}
