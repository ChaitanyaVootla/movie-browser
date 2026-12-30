"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseVelvetParams } from "./params";
import { runVelvet } from "./run-velvet";
import styles from "./velvet.module.css";

/**
 * The curtain of a grand old theatre at the edge of the night sky: midnight-blue velvet in deep folds, a worn gold fringe,
 * the title of pale silk on it. The nap keeps what the hand draws until a breath of air smooths it; pulled hard a whole
 * fold comes along. A click is a soft punch, the second sends someone along behind the cloth, the third raises the curtain:
 * the night goes on behind the title. One still with reduced motion. In development `?velvet=off` hides it.
 */
export default function VelvetLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, keep } = parseVelvetParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("velvet") === "off") return;
    return runVelvet(layer.current, { cloth: styles.cloth, night: styles.night }, { every, keep });
  }, [every, keep]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-velvet="" />;
}
