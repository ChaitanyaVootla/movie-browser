"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseBriefcaseParams } from "./params";
import { runBriefcase } from "./run-briefcase";
import styles from "./briefcase.module.css";

/**
 * Pulp Fiction. The briefcase lies shut beside the logo: black leather, brass
 * combination locks, scuffed corners. A thin line of gold leaks along its seam
 * and swells now and then, and more as the pointer comes near. A click or tap
 * on it lifts the lid a hand's width: gold light pours out of the gap, washes
 * over the hero and catches the logo's letters; then the lid comes down and the
 * case gives a little as it lands (`run-briefcase.ts`). What is inside is never
 * shown. Loaded with next/dynamic (ssr: false). With reduced motion it is one
 * still: the lid up a crack, the light on the letters.
 */
export default function BriefcaseLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const spillRef = useRef<HTMLCanvasElement>(null);
  const lettersRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const insideRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const rimGroupRef = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLCanvasElement>(null);
  const rimLightRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const baseLightRef = useRef<HTMLCanvasElement>(null);
  const seamRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, hold, leak, rest } = parseBriefcaseParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const spill = spillRef.current;
    const letters = lettersRef.current;
    const anchor = anchorRef.current;
    const inside = insideRef.current;
    const top = topRef.current;
    const rimGroup = rimGroupRef.current;
    const rim = rimRef.current;
    const rimLight = rimLightRef.current;
    const base = baseRef.current;
    const baseLight = baseLightRef.current;
    const seam = seamRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !spill || !letters || !anchor || !inside || !top || !rimGroup || !rim || !rimLight || !base || !baseLight || !seam || !hero) return;
    // Development only: ?briefcase=off leaves it out (the cost check's baseline);
    // ?briefcaseSeed=N replays one sequence of swells.
    const q = devQuery();
    if (q?.get("briefcase") === "off") return;
    const seed = q?.get("briefcaseSeed");
    return runBriefcase({
      layer,
      section: hero.section,
      article: hero.article,
      spill,
      letters,
      anchor,
      inside,
      top,
      rimGroup,
      rim,
      rimLight,
      base,
      baseLight,
      seam,
      params: { size, hold, leak, rest },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, hold, leak, rest]);

  const part = styles.part;
  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-briefcase="">
      <canvas ref={spillRef} className={styles.spill} />
      <div ref={lettersRef} className={styles.letters} />
      <div ref={anchorRef} className={styles.anchor}>
        <canvas ref={insideRef} className={`${part} ${styles.light}`} />
        <canvas ref={topRef} className={`${part} ${styles.top}`} />
        <div ref={rimGroupRef} className={styles.group}>
          <canvas ref={rimRef} className={part} />
          <canvas ref={rimLightRef} className={`${part} ${styles.light}`} />
        </div>
        <canvas ref={baseRef} className={part} />
        <canvas ref={baseLightRef} className={`${part} ${styles.light}`} />
        <canvas ref={seamRef} className={`${part} ${styles.light}`} />
      </div>
    </div>
  );
}
