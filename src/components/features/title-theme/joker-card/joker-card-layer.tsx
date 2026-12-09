"use client";

import { forwardRef, useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseJokerCardParams } from "./params";
import { runJokerCard } from "./run-joker-card";
import styles from "./joker-card.module.css";

/** One card: face and back back to back, its edges, and the light on each side. */
const CardElement = forwardRef<HTMLDivElement>(function CardElement(_props, ref) {
  return (
    <div ref={ref} className={styles.card}>
      <div data-side="face" className={styles.side}>
        <canvas />
        <i data-shade="" className={styles.shade} />
        <i data-glint="" className={styles.glint} />
      </div>
      <div data-side="back" className={`${styles.side} ${styles.back}`}>
        <canvas />
        <i data-shade="" className={styles.shade} />
        <i data-glint="" className={styles.glint} />
      </div>
      {/* The card's thickness along its two short edges: a hairline when it turns edge on. */}
      <i data-edge="top" className={styles.edge} />
      <i data-edge="bottom" className={styles.edge} />
    </div>
  );
});

/**
 * The Dark Knight: the Joker's calling card. One worn playing card falls the
 * way a card falls (tumbling end over end, sliding in swoops) through the dark
 * left of the hero, lands leaning against its bottom, lies there, and burns
 * from one corner, leaving a curl of smoke; then the next one falls. The
 * pointer bats a falling card, a click flicks one spinning across the hero,
 * scrolling is a wind that takes it up and back (`run-joker-card.ts`). Loaded
 * with next/dynamic (ssr: false). With reduced motion one card lies still at
 * the foot of the hero, face up.
 */
export default function JokerCardLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const flickRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, rest, burn, gapMin, gapMax, bandLeft, bandRight } = parseJokerCardParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const main = mainRef.current;
    const flick = flickRef.current;
    const shadow = shadowRef.current;
    const fx = fxRef.current;
    const section = layer?.closest("section");
    if (!layer || !main || !flick || !shadow || !fx || !(section instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?jokerCard=off leaves it out (the cost check's baseline);
    // ?jokerSeed=N replays one run.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("jokerCard") === "off") return;
    const seed = q?.get("jokerSeed");
    return runJokerCard({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      main,
      flick,
      shadow,
      fx,
      params: { size, rest, burn, gapMin, gapMax, bandLeft, bandRight },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, rest, burn, gapMin, gapMax, bandLeft, bandRight]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-joker-card="">
      <div ref={shadowRef} className={styles.shadow} />
      <CardElement ref={mainRef} />
      <canvas ref={fxRef} className={styles.fx} />
      <CardElement ref={flickRef} />
    </div>
  );
}
