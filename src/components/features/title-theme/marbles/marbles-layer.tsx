"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import styles from "./marbles.module.css";
import { parseGadgetParams } from "./params";
import { runGadget } from "./run-gadget";

/**
 * Oppenheimer (skin id `marbles`, kept from the first version): the Trinity
 * gadget in its tower frame beside the logo, a counter strapped to it. A click
 * or tap starts the countdown; at zero the hero goes white and the light
 * blooms away (`run-gadget.ts`). The sphere sways on its hoist in the
 * pointer's wind. Loaded with next/dynamic (ssr: false). With reduced motion
 * it hangs still and never counts.
 */
export default function MarblesLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLCanvasElement>(null);
  const hungRef = useRef<HTMLDivElement>(null);
  const sphereRef = useRef<HTMLCanvasElement>(null);
  const clockRef = useRef<HTMLCanvasElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const bloomRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, gap, phoneX, drop, flash } = parseGadgetParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const frame = frameRef.current;
    const hung = hungRef.current;
    const sphere = sphereRef.current;
    const clock = clockRef.current;
    const flashEl = flashRef.current;
    const bloom = bloomRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !frame || !hung || !sphere || !clock || !flashEl || !bloom || !hero) return;
    // Development only: ?marbles=off leaves it out (the cost check's baseline).
    const q = devQuery();
    if (q?.get("marbles") === "off") return;
    return runGadget({
      layer,
      section: hero.section,
      article: hero.article,
      frame,
      hung,
      sphere,
      clock,
      flash: flashEl,
      bloom,
      params: { size, gap, phoneX, drop, flash },
      reducedMotion: prefersReducedMotion(),
    });
  }, [size, gap, phoneX, drop, flash]);

  return (
    <div className={styles.fade} aria-hidden="true">
      <div ref={layerRef} className={styles.layer} data-marbles="">
        <canvas ref={frameRef} className={styles.canvas} />
        <div ref={hungRef} className={styles.hung}>
          <canvas ref={sphereRef} className={styles.canvas} />
          <canvas ref={clockRef} className={styles.canvas} />
        </div>
        <div ref={bloomRef} className={styles.bloom} />
        <div ref={flashRef} className={styles.flash} />
      </div>
    </div>
  );
}
