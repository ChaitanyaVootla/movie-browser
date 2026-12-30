"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseRibbedGlassParams } from "./params";
import styles from "./ribbed-glass.module.css";
import { runRibbedGlass } from "./run-ribbed-glass";

/**
 * A heavy pane of ribbed glass on a steel rail in front of the title. Behind every rib the word is written by another
 * hand: chalk, crayon, stitches, carved wood. Push it, throw it, knock on it. One still with reduced motion.
 * In development `?ribbedGlass=off` hides it and `?glassSeed=3` fixes its choices.
 */
export default function RibbedGlassLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { rest, weight, every } = parseRibbedGlassParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current || devQuery()?.get("ribbedGlass") === "off") return;
    return runRibbedGlass(layer.current, canvas.current, { rest, weight, every });
  }, [rest, weight, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-ribbed-glass="">
      <canvas ref={canvas} />
    </div>
  );
}
