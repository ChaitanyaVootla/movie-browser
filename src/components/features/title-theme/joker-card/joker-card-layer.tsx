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

/** Card slots in the layer: up to 3 cards in play at once (2 on a phone). */
const SLOTS = 3;

/**
 * The Dark Knight: the Joker's calling cards. A few worn playing cards fall the
 * way cards fall (tumbling end over end, sliding in swoops) through the dark
 * left of the hero, a couple of seconds apart, and land leaning against its
 * bottom. Each lies there a moment, then does a trick: it stands up, twirls,
 * and is flicked by an unseen hand to stick into the floor at an angle, and
 * burns there from one corner, leaving a curl of smoke. The pointer bats a
 * falling card, a click flicks one spinning across the hero, scrolling is a
 * wind that takes them up and back (`run-joker-card.ts`). Loaded with
 * next/dynamic (ssr: false). With reduced motion a few cards lie still at the
 * foot of the hero, face up.
 */
export default function JokerCardLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fxRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const flickRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, rest, burn, gapMin, gapMax, bandLeft, bandRight } = parseJokerCardParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const flick = flickRef.current;
    const section = layer?.closest("section");
    if (!layer || !flick || !(section instanceof HTMLElement)) return;
    const slots = [];
    for (let i = 0; i < SLOTS; i++) {
      const card = cardRefs.current[i];
      const shadow = shadowRefs.current[i];
      const fx = fxRefs.current[i];
      if (card && shadow && fx) slots.push({ card, shadow, fx });
    }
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
      slots,
      flick,
      params: { size, rest, burn, gapMin, gapMax, bandLeft, bandRight },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, rest, burn, gapMin, gapMax, bandLeft, bandRight]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-joker-card="">
      {Array.from({ length: SLOTS }, (_, i) => (
        <div
          key={`shadow-${i}`}
          ref={(el) => {
            shadowRefs.current[i] = el;
          }}
          className={styles.shadow}
        />
      ))}
      {Array.from({ length: SLOTS }, (_, i) => (
        <CardElement
          key={`card-${i}`}
          ref={(el) => {
            cardRefs.current[i] = el;
          }}
        />
      ))}
      {Array.from({ length: SLOTS }, (_, i) => (
        <canvas
          key={`fx-${i}`}
          ref={(el) => {
            fxRefs.current[i] = el;
          }}
          className={styles.fx}
        />
      ))}
      <CardElement ref={flickRef} />
    </div>
  );
}
