"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseToyScalpelParams } from "./params";
import { runToyScalpel } from "./run-toy-scalpel";
import styles from "./toy-scalpel.module.css";

/**
 * The Good Doctor. The yellow plastic toy scalpel from his brother, scratched and chewed,
 * turned over now and then by unseen fingers. The pointer turns it; a click is the moment he
 * sees it: a heart, lungs or the bones of a hand draw themselves in the air in fine lines with
 * their measures, turn, and fade. With reduced motion the toy hangs still beside a finished heart.
 */
export default function ToyScalpelLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const toy = useRef<HTMLCanvasElement>(null);
  const organ = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLCanvasElement>(null);
  const { size, turn } = parseToyScalpelParams(params);
  useEffect(() => {
    if (!layer.current || !toy.current || !organ.current || !marks.current) return;
    return runToyScalpel({ layer: layer.current, toy: toy.current, organ: organ.current, marks: marks.current, params: { size, turn } });
  }, [size, turn]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-toy-scalpel="">
      <canvas ref={organ} className={styles.sight} />
      <canvas ref={marks} className={styles.sight} />
      <canvas ref={toy} className={styles.toy} />
    </div>
  );
}
