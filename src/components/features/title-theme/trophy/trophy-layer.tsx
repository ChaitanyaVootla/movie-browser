"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseTrophyParams } from "./params";
import { runTrophy } from "./run-trophy";
import styles from "./trophy.module.css";

/**
 * Elite. The school's gold cup on its black base, arms that mean nothing, somebody's
 * fingerprints on the shine, itself again in the polished floor, the light of
 * the pool drifting on the wall. A police light comes
 * round the wall and through the gold at intervals. A pointer: the room slides in the
 * gold. A click: it is knocked, hangs on the edge of its base, a camera flashes, and it
 * clatters back on to its foot.
 */
export default function TrophyLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const mirror = useRef<HTMLCanvasElement>(null);
  const cup = useRef<HTMLCanvasElement>(null);
  const { size, police } = parseTrophyParams(params);
  useEffect(() => {
    if (!layer.current || !near.current || !far.current || !beam.current || !flash.current || !shade.current || !mirror.current || !cup.current) return;
    return runTrophy({ layer: layer.current, water: [near.current, far.current], beam: beam.current, flash: flash.current, shade: shade.current, mirror: mirror.current, cup: cup.current, params: { size, police } });
  }, [size, police]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-trophy="">
      <div className={styles.wall}>
        <div className={styles.pool}>
          <canvas ref={near} className={styles.water} />
          <canvas ref={far} className={styles.water} />
        </div>
        <div className={styles.round}>
          <div ref={beam} className={styles.beam} />
        </div>
        <div ref={flash} className={styles.flash} />
      </div>
      <canvas ref={mirror} className={styles.mirror} />
      <div ref={shade} className={styles.shade} />
      <canvas ref={cup} className={styles.cup} />
    </div>
  );
}
