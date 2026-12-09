"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTumbleweedParams } from "./params";
import { runTumbleweed } from "./run-tumbleweed";
import styles from "./tumbleweed.module.css";

/**
 * Breaking Bad: tumbleweeds blowing across the desert floor of the hero
 * (`run-tumbleweed.ts`). Purely decorative: aria-hidden, pointer-events none,
 * input read passively on window. With reduced motion it draws one still
 * tumbleweed resting in the scrub.
 *
 * Loaded with next/dynamic (ssr: false), so none of this is in entry JS.
 */
export default function TumbleweedLayer({ params }: { params?: SkinParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  // Params arrive as a fresh object each render; key the effect on their content.
  const key = JSON.stringify(parseTumbleweedParams(params));

  useEffect(() => {
    const canvas = ref.current;
    const skin = canvas?.parentElement;
    const hero = canvas?.closest("[data-hero-root]");
    if (!canvas || !skin || !(hero instanceof HTMLElement)) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dustCanvas = dustRef.current;
    const dustCtx = dustCanvas?.getContext("2d") ?? null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const parsed = parseTumbleweedParams(JSON.parse(key) as SkinParams);
    return runTumbleweed({ canvas, ctx, dustCanvas, dustCtx, skin, hero, params: parsed, reducedMotion });
  }, [key]);

  return (
    <div aria-hidden="true" className={styles.layer}>
      {/* The soft dust (veil, haze, wisps): half the frame rate, CSS-pixel resolution. */}
      <canvas ref={dustRef} data-tumbleweed-dust="" className={styles.canvas} />
      <canvas ref={ref} data-tumbleweed="" className={styles.canvas} />
    </div>
  );
}
