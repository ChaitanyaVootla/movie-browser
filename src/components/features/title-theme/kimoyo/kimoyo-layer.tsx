"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./kimoyo.module.css";
import { parseKimoyoParams } from "./params";
import { runKimoyo } from "./run-kimoyo";

/**
 * Black Panther. A bracelet of kimoyo beads leaning beside the title: matte black, each with its own
 * etched mark, three of them breathing violet. The bead nearest a pointer lights up; a click makes a
 * bead throw up a running cat in black vibranium sand, which falls back to grains. Reduced motion: a still.
 */
export default function KimoyoLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, breath } = parseKimoyoParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runKimoyo(layer.current, canvas.current, { size, breath });
  }, [size, breath]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-kimoyo="">
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
