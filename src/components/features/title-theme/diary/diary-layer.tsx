"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseDiaryParams } from "./params";
import { runDiary } from "./run-diary";
import styles from "./diary.module.css";

/**
 * Chamber of Secrets: Tom Riddle's diary lies open above the title. Now and
 * then a line of ink writes itself on its page and sinks back into the paper.
 * Hold the pointer (or drag a finger) on the pages to write: your ink soaks
 * away and the diary answers on the facing page. Click or tap the book for a
 * stab: a stain wells up, runs, and the paper drinks it back. Scrolling lifts
 * the page corners (`run-diary.ts`). Loaded with next/dynamic (ssr: false).
 */
export default function DiaryLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, tilt, every, first, x, phoneX } = parseDiaryParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const section = layer?.closest("section");
    if (!layer || !canvas || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?diary=off leaves it out (the cost check's baseline); ?diarySeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("diary") === "off") return;
    const seed = q?.get("diarySeed");
    return runDiary({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      canvas,
      params: { size, tilt, every, first, x, phoneX },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, tilt, every, first, x, phoneX]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-diary="">
      <canvas ref={canvasRef} className={styles.book} />
    </div>
  );
}
