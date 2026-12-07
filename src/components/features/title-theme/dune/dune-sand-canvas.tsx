"use client";

import { useEffect, useRef } from "react";
import { parseDuneParams, type SkinParams } from "../skin-params";
import styles from "../title-skin.module.css";
import { runDuneSand } from "./run-dune-sand";

/**
 * Dune: the hero logo as loose sand and a sandworm breaching beside it
 * (`run-dune-sand.ts`). Progressive enhancement over the real logo `<img>`:
 * the image stays until the canvas has drawn the sand underneath it, and then
 * is only faded out (it stays in the DOM for readers and crawlers). With
 * reduced motion, no 2D canvas, or no logo image, nothing happens.
 *
 * Loaded with next/dynamic (ssr: false), so none of this is in entry JS.
 */
export default function DuneSandCanvas({ params }: { params?: SkinParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { grainCap } = parseDuneParams(params);

  useEffect(() => {
    const canvas = ref.current;
    const skin = canvas?.parentElement;
    const container = skin?.parentElement;
    const hero = canvas?.closest("[data-hero-root]");
    if (!canvas || !skin || !container || !(hero instanceof HTMLElement)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    return runDuneSand({ canvas, ctx, skin, container, hero, grainCap });
  }, [grainCap]);

  return <canvas ref={ref} data-dune-sand="" className={styles.duneCanvas} aria-hidden="true" />;
}
