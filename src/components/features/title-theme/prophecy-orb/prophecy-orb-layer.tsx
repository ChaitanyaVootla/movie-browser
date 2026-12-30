"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseProphecyParams } from "./params";
import styles from "./prophecy-orb.module.css";
import { runProphecyOrb } from "./run-prophecy-orb";

/**
 * Order of the Phoenix. A prophecy from the hall where they are kept: a dusty glass ball
 * in the talons of its brass stand, white-blue mist turning inside, others out of focus on
 * the shelf behind. The mist gathers to the glass where the pointer is. A click wakes it:
 * a face almost forms, hairline cracks run, it dims, and slowly comes back.
 */
export default function ProphecyOrbLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const aisle = useRef<HTMLCanvasElement>(null);
  const answer = useRef<HTMLCanvasElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLCanvasElement>(null);
  const stand = useRef<HTMLCanvasElement>(null);
  const { size, turn } = parseProphecyParams(params);
  useEffect(() => {
    if (!layer.current || !aisle.current || !answer.current || !halo.current || !orb.current || !stand.current) return;
    return runProphecyOrb({ layer: layer.current, aisle: aisle.current, answer: answer.current, halo: halo.current, orb: orb.current, stand: stand.current, params: { size, turn } });
  }, [size, turn]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-prophecy-orb="">
      <div ref={halo} className={styles.halo} />
      <canvas ref={orb} className={styles.moving} />
      <canvas ref={stand} className={styles.moving} />
      <canvas ref={aisle} className={styles.part} />
      <canvas ref={answer} className={styles.answer} />
    </div>
  );
}
