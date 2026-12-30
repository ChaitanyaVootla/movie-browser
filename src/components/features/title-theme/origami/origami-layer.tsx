"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./origami.module.css";
import { parseOrigamiParams } from "./params";
import { runOrigami } from "./run-origami";

/**
 * Money Heist. The Professor's red paper bird stands on a dark table beside the
 * title. It stirs in a draught; a click unfolds it, crease by crease, to one
 * square sheet and folds the next figure from it (crane, boat, pajarita). A few
 * banknotes of our own engraving fall behind it. With reduced motion all is still.
 */
export default function OrigamiLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const notes = useRef<HTMLDivElement>(null);
  const { size, stir, notes: count } = parseOrigamiParams(params);
  useEffect(() => {
    if (!layer.current || !paper.current || !notes.current) return;
    return runOrigami({ layer: layer.current, paper: paper.current, notes: notes.current, params: { size, stir, notes: count } });
  }, [size, stir, count]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-origami="">
      <div ref={notes} className={styles.notes} />
      <canvas ref={paper} className={styles.paper} />
    </div>
  );
}
