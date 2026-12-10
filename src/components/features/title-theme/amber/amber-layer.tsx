"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseAmberParams } from "./params";
import { runAmber } from "./run-amber";
import styles from "./amber.module.css";

/**
 * Jurassic Park. Where it began: a rough piece of amber lies beside the logo,
 * brown and nearly opaque, a small warm light breathing and wandering behind it so the
 * insect is just there. The pointer is a torch: as it passes behind the
 * stone the amber lights up honey-gold from inside, only where the light is,
 * and the mosquito in it shows, legs, wings and all. Left alone, a light passes
 * behind it every few seconds; a touch holds it there; a click or tap on the
 * stone floods it with light for a moment (`run-amber.ts`). Loaded with
 * next/dynamic (ssr: false). With reduced motion it is one still with the faint glow.
 */
export default function AmberLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const torchRef = useRef<HTMLCanvasElement>(null);
  const haloRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef<HTMLCanvasElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const litRef = useRef<HTMLCanvasElement>(null);
  const emberRef = useRef<HTMLDivElement>(null);
  const emberLitRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, rest, reach } = parseAmberParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const torch = torchRef.current;
    const halo = haloRef.current;
    const dark = darkRef.current;
    const reveal = revealRef.current;
    const lit = litRef.current;
    const ember = emberRef.current;
    const emberLit = emberLitRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !torch || !halo || !dark || !reveal || !lit || !ember || !emberLit || !hero) return;
    // Development only: ?amber=off leaves it out (the cost check's baseline);
    // ?amberSeed=N replays one sequence of passes.
    const q = devQuery();
    if (q?.get("amber") === "off") return;
    const seed = q?.get("amberSeed");
    return runAmber({
      layer,
      section: hero.section,
      article: hero.article,
      torch,
      halo,
      dark,
      reveal,
      lit,
      ember,
      emberLit,
      params: { size, rest, reach },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, rest, reach]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-amber="">
      <canvas ref={torchRef} className={`${styles.part} ${styles.glow}`} />
      <canvas ref={haloRef} className={`${styles.part} ${styles.glow}`} />
      <canvas ref={darkRef} className={styles.part} />
      <div ref={emberRef} className={styles.ember}>
        <canvas ref={emberLitRef} className={`${styles.part} ${styles.emberLit}`} />
      </div>
      <div ref={revealRef} className={styles.reveal}>
        <canvas ref={litRef} className={`${styles.part} ${styles.lit}`} />
      </div>
    </div>
  );
}
