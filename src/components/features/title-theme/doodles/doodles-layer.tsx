"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseDoodlesParams } from "./params";
import { runDoodles } from "./run-doodles";
import styles from "./doodles.module.css";

/**
 * Deadpool breaks the fourth wall, so he defaces our page: red wax-crayon
 * doodles drawn stroke by stroke on the hero, pointing at its real UI (a heart
 * round the logo's last letters, an arrow at the Trailer button, a stick-figure
 * Deadpool waving from the top of the logo, a star by the rating, and more).
 * Finished lines "boil" like hand-drawn animation; every so often one is
 * scribbled out and another drawn. Pointer over one makes it boil harder and
 * grow; a click on empty hero space draws a heart; scrolling makes the figure
 * cover his eyes (`run-doodles.ts`). Loaded with next/dynamic (ssr: false).
 * With reduced motion: three finished doodles, still.
 */
export default function DoodlesLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, count, phoneCount, swapMin, swapMax, boilMs } = parseDoodlesParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const section = layer?.closest("section");
    if (!layer || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?doodles=off leaves them out (the cost check's baseline);
    // ?doodlesSeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("doodles") === "off") return;
    const seed = q?.get("doodlesSeed");
    return runDoodles({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { size, count, phoneCount, swapMin, swapMax, boilMs },
      reducedMotion,
      canvasClass: styles.doodle,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, count, phoneCount, swapMin, swapMax, boilMs]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-doodles="" />;
}
