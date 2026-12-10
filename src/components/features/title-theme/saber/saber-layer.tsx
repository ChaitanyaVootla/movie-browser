"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSaberParams } from "./params";
import { runSaber } from "./run-saber";
import styles from "./saber.module.css";

/**
 * Star Wars: Luke's lightsaber, lying under the title like an underline. It
 * lies dark for a moment, then ignites by itself: the blade grows out of the
 * hilt, hums (a flickering core, a breathing glow) and lights our logo's lower
 * edge and the dark ground round it. The pointer near the blade makes the hum
 * rise, a fast pass across it leaves a fan of afterglow, a click or tap turns
 * it off and on, and scrolling draws it back into the hilt (`run-saber.ts`).
 * Loaded with next/dynamic (ssr: false). With reduced motion it lies lit and still.
 */
export default function SaberLayer({ params }: { params?: SkinParams }) {
  const lightRef = useRef<HTMLDivElement>(null);
  const solidRef = useRef<HTMLDivElement>(null);
  const groundRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);
  const glowClipRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLCanvasElement>(null);
  const coreClipRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLCanvasElement>(null);
  const hiltRef = useRef<HTMLCanvasElement>(null);
  const hiltLightRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { hue, size, igniteDelay, unstable, faceX, faceY, faceR } = parseSaberParams(params);

  useEffect(() => {
    const light = lightRef.current;
    const solid = solidRef.current;
    const ground = groundRef.current;
    const trail = trailRef.current;
    const glowClip = glowClipRef.current;
    const glow = glowRef.current;
    const shadow = shadowRef.current;
    const logo = logoRef.current;
    const coreClip = coreClipRef.current;
    const core = coreRef.current;
    const hilt = hiltRef.current;
    const hiltLight = hiltLightRef.current;
    const section = solid?.closest("section");
    if (
      !light ||
      !solid ||
      !ground ||
      !trail ||
      !glowClip ||
      !glow ||
      !shadow ||
      !logo ||
      !coreClip ||
      !core ||
      !hilt ||
      !hiltLight ||
      !(section instanceof HTMLElement)
    )
      return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?saber=off leaves it out (the cost check's baseline); ?saber=lit starts it lit;
    // ?saberSeed=N replays one hum.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("saber") === "off") return;
    const seed = q?.get("saberSeed");
    return runSaber({
      layer: solid,
      section,
      article: solid.closest<HTMLElement>("[data-title-theme]"),
      parts: { ground, trail, glowClip, glow, shadow, logo, coreClip, core, hilt, hiltLight },
      params: { hue, size, igniteDelay: q?.get("saber") === "lit" ? 0 : igniteDelay, unstable, faceX, faceY, faceR },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [hue, size, igniteDelay, unstable, faceX, faceY, faceR]);

  return (
    <>
      <div ref={lightRef} aria-hidden="true" className={styles.light} data-saber-light="">
        <div ref={groundRef} className={styles.ground} />
        <canvas ref={trailRef} className={`${styles.sprite} ${styles.live}`} />
        <div ref={glowClipRef} className={styles.clip}>
          <canvas ref={glowRef} className={`${styles.sprite} ${styles.live}`} />
        </div>
      </div>
      <div ref={solidRef} aria-hidden="true" className={styles.solid} data-saber="">
        <div ref={shadowRef} className={styles.shadow} />
        <canvas ref={logoRef} className={`${styles.sprite} ${styles.live}`} />
        <div ref={coreClipRef} className={styles.clip}>
          <canvas ref={coreRef} className={`${styles.sprite} ${styles.live}`} />
        </div>
        <canvas ref={hiltRef} className={styles.sprite} />
        <canvas ref={hiltLightRef} className={`${styles.sprite} ${styles.live}`} />
      </div>
    </>
  );
}
