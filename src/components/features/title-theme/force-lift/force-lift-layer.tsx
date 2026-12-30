"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./force-lift.module.css";
import { parseForceLiftParams } from "./params";
import { runForceLift } from "./run-force-lift";

/**
 * The Mandalorian: the title stands in the picture's wet flat, and something over that flat pulls. Point at a
 * letter and it comes off the ground, heavy and trembling, water and pebbles rising with it; carry it, let it
 * skip over the mirror, or draw a globe of water out of the flat itself. With reduced motion the title only
 * stands in calm water.
 */
export default function ForceLiftLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, height } = parseForceLiftParams(params);
  useEffect(() => {
    if (!layer.current) return;
    return runForceLift(layer.current, styles.air, { every, height });
  }, [every, height]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-force-lift="" />;
}
