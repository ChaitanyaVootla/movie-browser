"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseRoseVineParams } from "./params";
import styles from "./rose-vine.module.css";
import { runRoseVine } from "./run-rose-vine";

/**
 * An old rose, grown out of the dark round the title: thorns, leaves, deep red velvet flowers in the ballroom's light. A
 * bud opens by itself and a petal sails down. The hand bends the branch and plucks petals; a click opens a bud, the next
 * shakes the branch, the third turns all of it to gold. One still with reduced motion.
 * In development `?roseVine=off` hides it and `?roseSeed=5` fixes how it has grown.
 */
export default function RoseVineLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { every } = parseRoseVineParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current || devQuery()?.get("roseVine") === "off") return;
    return runRoseVine(layer.current, canvas.current, { every });
  }, [every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-rose-vine="">
      <canvas ref={canvas} />
    </div>
  );
}
