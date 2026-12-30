"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePostItParams } from "./params";
import { runPostIt } from "./run-post-it";
import styles from "./post-it.module.css";

/**
 * Grey's Anatomy. The Post-it wedding: a blue sticky note stuck to the end of the title,
 * a pen in an unseen hand writing the vows. A passing pointer lifts and curls the nearer
 * corner; a click writes the next vow and signs both names, the click after that puts a
 * fresh note over it. With reduced motion the note hangs there, finished and signed.
 */
export default function PostItLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLCanvasElement>(null);
  const { size, draught } = parsePostItParams(params);
  useEffect(() => {
    if (!layer.current || !note.current) return;
    return runPostIt({ layer: layer.current, note: note.current, params: { size, draught } });
  }, [size, draught]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-post-it="">
      <canvas ref={note} className={styles.note} />
    </div>
  );
}
