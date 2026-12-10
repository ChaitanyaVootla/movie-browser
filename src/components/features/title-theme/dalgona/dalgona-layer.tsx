"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf, prefersReducedMotion } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseDalgonaParams } from "./params";
import { runDalgona } from "./run-dalgona";
import styles from "./dalgona.module.css";

/**
 * Squid Game: the dalgona in its tin, an umbrella pressed into it. The pointer
 * is the needle (it scores the line it runs along), a click or tap sends a
 * crack running, the third snaps it and a fresh one arrives
 * (`run-dalgona.ts`). Loaded with next/dynamic (ssr: false). With reduced
 * motion it is the whole candy with the needle laid on the rim.
 */
export default function DalgonaLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLCanvasElement>(null);
  const needleRef = useRef<HTMLCanvasElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const glintRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, x, y, cracks } = parseDalgonaParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const stage = stageRef.current;
    const needle = needleRef.current;
    const glintClip = clipRef.current;
    const glint = glintRef.current;
    const hero = layer ? heroOf(layer) : null;
    if (!layer || !stage || !needle || !glintClip || !glint || !hero) return;
    // Development only: ?dalgona=off leaves it out (the cost check's baseline); ?dalgonaSeed=N replays.
    const q = devQuery();
    if (q?.get("dalgona") === "off") return;
    const seed = q?.get("dalgonaSeed");
    return runDalgona({
      layer,
      section: hero.section,
      article: hero.article,
      stage,
      needle,
      glintClip,
      glint,
      params: { size, x, y, cracks },
      reducedMotion: prefersReducedMotion(),
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, x, y, cracks]);

  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-dalgona="">
      <canvas ref={stageRef} className={styles.stage} />
      <div ref={clipRef} className={styles.glintClip}>
        <div ref={glintRef} className={styles.glint} />
      </div>
      <canvas ref={needleRef} className={styles.needle} />
    </div>
  );
}
