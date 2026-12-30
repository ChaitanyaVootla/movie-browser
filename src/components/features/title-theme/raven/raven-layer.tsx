"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseRavenParams } from "./params";
import styles from "./raven.module.css";
import { runRaven } from "./run-raven";

/**
 * Game of Thrones: a raven stands on the title and watches you with one eye. A click sends him past the
 * lens and round behind the throne's swords while the dragon in them follows him with its eyes; a hand
 * held still he comes to, and lands where it lets go (`run-raven.ts`). With reduced motion he only stands there.
 */
export default function RavenLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, perch, restless } = parseRavenParams(params);

  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    // Development only: ?raven=off leaves it out (the cost check's baseline); ?ravenSeed=N replays.
    const q = devQuery();
    if (q?.get("raven") === "off") return;
    const seed = q?.get("ravenSeed");
    return runRaven({ layer: layer.current, canvas: canvas.current, params: { size, perch, restless }, seed: seed ? Number(seed) : undefined });
  }, [size, perch, restless]);

  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-raven="">
      <canvas ref={canvas} className={styles.bird} />
    </div>
  );
}
