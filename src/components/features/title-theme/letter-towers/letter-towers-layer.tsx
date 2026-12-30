"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./letter-towers.module.css";
import { parseLetterTowersParams } from "./params";
import { runLetterTowers } from "./run-letter-towers";

/**
 * The Amazing Spider-Man: you look straight down on the city at night, and the letters of the title are the flat roofs
 * of its towers. Their fronts drop hundreds of metres to a street where the traffic creeps. The pointer leans you over
 * the edge, a drag turns the view, a touch puts a tower's lights out storey by storey, and the third one brings the morning.
 */
export default function LetterTowersLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { lean, every, traffic } = parseLetterTowersParams(params);
  useEffect(() => {
    if (!layer.current) return;
    return runLetterTowers({ layer: layer.current, params: { lean, every, traffic } });
  }, [lean, every, traffic]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-letter-towers="" />;
}
