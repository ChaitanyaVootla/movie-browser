"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./oranges.module.css";
import { parseOrangesParams } from "./params";
import { runOranges } from "./run-oranges";

/**
 * The Godfather. A torn paper bag tipped over beside the title and oranges on a
 * dark table: one rolls out along the baseline and stops at the last letter. The
 * pointer nudges them and they really roll. A click lets the next one fall. In this
 * film oranges come before a death: with the third, the light goes for a breath, and
 * when it is back they lie as they lay. With reduced motion it is a still life.
 */
export default function OrangesLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const { size, dim } = parseOrangesParams(params);
  useEffect(() => {
    if (!layer.current || !view.current || !dark.current) return;
    return runOranges({ layer: layer.current, view: view.current, dark: dark.current, params: { size, dim } });
  }, [size, dim]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-oranges="">
      <div ref={dark} className={styles.dark} />
      <canvas ref={view} className={styles.view} />
    </div>
  );
}
