"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import surface from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import styles from "./ember-bed.module.css";
import { parseEmberBedParams } from "./params";
import { runEmberBed } from "./run-ember-bed";

/**
 * A storm at night and a small fire in the snow at the foot of the title; its sparks fly over to the ones in the
 * picture. The pointer is the wind: a slow stroke feeds the fire, a fast one nearly kills it, a still hand shelters
 * it; a stick from the pile can be laid on. One still with reduced motion.
 * In development `?emberBed=off` hides it and `?emberSeed=3` fixes the night.
 */
export default function EmberBedLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLCanvasElement>(null);
  const { size, storm: blow, every } = parseEmberBedParams(params);
  useEffect(() => {
    if (!layer.current || !title.current || devQuery()?.get("emberBed") === "off") return;
    return runEmberBed(layer.current, title.current, styles.storm, surface.canvas, { size, storm: blow, every });
  }, [size, blow, every]);
  return (
    <>
      <div ref={layer} aria-hidden="true" className={styles.layer} data-ember-bed="" />
      <div aria-hidden="true" className={styles.title}>
        <canvas ref={title} />
      </div>
    </>
  );
}
