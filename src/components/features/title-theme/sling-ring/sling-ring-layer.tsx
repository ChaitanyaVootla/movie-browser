"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseSlingRingParams } from "./params";
import { runSlingRing } from "./run-sling-ring";
import styles from "./sling-ring.module.css";

/**
 * Doctor Strange: a sling-ring portal, a ring of sparks over the logo's right
 * half. It opens by itself (a short arc runs round, closes into a circle and
 * widens), turns and sheds sparks along its tangent, shows a cold snowy place
 * inside, and throws warm light on the letters; after a while it narrows to a
 * point of light and rests. Circling the pointer over the hero's empty left
 * draws one open where the circle was; the pointer striking its edge throws
 * sparks; a click or tap closes it or opens one there; scrolling narrows and
 * shuts it (`run-sling-ring.ts`). Loaded with next/dynamic (ssr: false). With
 * reduced motion it is one composed still: the portal open, sparks in flight.
 */
export default function SlingRingLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const p = parseSlingRingParams(params);
  const { size, phoneSize, homeX, homeY, sparks, openMin, openMax, restMin, restMax, faceX, faceY, faceR, figureX0, figureX1 } = p;

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const glow = glowRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !canvas || !glow || !hero) return;
    // Development only: ?sling=off leaves it out (the cost check's baseline); ?slingSeed=N replays a run.
    const q = devQuery();
    if (q?.get("sling") === "off") return;
    const seed = q?.get("slingSeed");
    return runSlingRing({
      layer,
      section: hero.section,
      article: hero.article,
      canvas,
      glow,
      params: { size, phoneSize, homeX, homeY, sparks, openMin, openMax, restMin, restMax, faceX, faceY, faceR, figureX0, figureX1 },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, phoneSize, homeX, homeY, sparks, openMin, openMax, restMin, restMax, faceX, faceY, faceR, figureX0, figureX1]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-sling-ring="">
      <div ref={glowRef} className={styles.glow} />
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
