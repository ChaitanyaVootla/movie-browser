"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./fizz-glass.module.css";
import { parseFizzGlassParams } from "./params";
import { runFizzGlass } from "./run-fizz-glass";

/**
 * The morning after: a big glass of water on a dark counter, in the gold light behind the three of them. Shortly after the
 * page opens a tablet hops in and fizzes. Take the glass and the water swings; a click sends the next tablet; the third
 * go sends all of them, it boils over, and when the froth is gone a gold ring lies in the glass. One picture with reduced motion.
 * In development `?fizzGlass=off` hides it and `?fizzSeed=3` fixes its chance.
 */
export default function FizzGlassLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { every } = parseFizzGlassParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current || devQuery()?.get("fizzGlass") === "off") return;
    return runFizzGlass(layer.current, canvas.current, { every });
  }, [every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-fizz-glass="">
      <canvas ref={canvas} />
    </div>
  );
}
