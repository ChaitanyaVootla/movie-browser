"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./leaf-pile.module.css";
import { parseLeafPileParams } from "./params";
import { runLeafPile } from "./run-leaf-pile";

/**
 * A deep pile of dry autumn leaves, blown together against the foot of the title. The pointer is wind, a drag ploughs
 * through it and throws an armful up, a click kicks it from below; the third go gathers every leaf into one slow
 * column of gold. One still with reduced motion.
 * In development `?leafPile=off` hides it and `?leafSeed=3` fixes the pile.
 */
export default function LeafPileLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, wind, every } = parseLeafPileParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current || devQuery()?.get("leafPile") === "off") return;
    return runLeafPile(layer.current, canvas.current, { size, wind, every });
  }, [size, wind, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-leaf-pile="">
      <canvas ref={canvas} />
    </div>
  );
}
