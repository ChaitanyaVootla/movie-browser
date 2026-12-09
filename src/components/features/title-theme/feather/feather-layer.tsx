"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseFeatherParams } from "./params";
import { runFeather } from "./run-feather";
import styles from "./feather.module.css";

/**
 * Forrest Gump: the white feather, falling the way a feather falls (long
 * see-saw arcs, now and then an updraft), landing about once a minute and
 * lifting again. The visitor is the wind: the pointer pushes it and can keep
 * it up, a click or tap is a puff, scrolling down sends it up and away
 * (`run-feather.ts`). Loaded with next/dynamic (ssr: false), so none of this is
 * in a route's entry JS. With reduced motion it lies still at the foot of the hero.
 */
export default function FeatherLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const underRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, gusts, landEvery, landX, faceX, faceY, faceR } = parseFeatherParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const top = topRef.current;
    const under = underRef.current;
    const shadow = shadowRef.current;
    const section = layer?.closest("section");
    if (!layer || !top || !under || !shadow || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?feather=off leaves it out (the cost check's baseline);
    // ?feather=land starts it coming down; ?featherSeed=N replays one fall.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("feather") === "off") return;
    const seed = q?.get("featherSeed");
    return runFeather({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      top,
      under,
      shadow,
      params: { size, gusts, landEvery, landX, faceX, faceY, faceR },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
      landNow: q?.get("feather") === "land",
    });
  }, [size, gusts, landEvery, landX, faceX, faceY, faceR]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-feather="">
      <div ref={shadowRef} className={styles.shadow} />
      <canvas ref={topRef} className={styles.sprite} />
      <canvas ref={underRef} className={styles.sprite} />
    </div>
  );
}
