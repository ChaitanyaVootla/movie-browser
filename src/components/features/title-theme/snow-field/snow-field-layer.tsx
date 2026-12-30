"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseSnowFieldParams } from "./params";
import { runSnowField } from "./run-snow-field";
import styles from "./snow-field.module.css";

/**
 * The Empire Strikes Back: the cold of the ice planet comes out of the still. Deep snow lies from under the two men to
 * the foot of the title, lit by the still's own light, and a blizzard drives over it. A drag ploughs it, a click kicks
 * it up, the third go stops the storm in the air. One still picture with reduced motion.
 * In development `?snowField=off` hides it and `?snowSeed=3` fixes the snow.
 */
export default function SnowFieldLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const snow = useRef<HTMLCanvasElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const tint = useRef<HTMLCanvasElement>(null);
  const feet = useRef<HTMLCanvasElement>(null);
  const { depth, wind, every } = parseSnowFieldParams(params);
  useEffect(() => {
    if (!layer.current || !snow.current || !over.current || !tint.current || !feet.current || devQuery()?.get("snowField") === "off") return;
    return runSnowField(layer.current, { snow: snow.current, over: over.current, tint: tint.current, feet: feet.current }, { depth, wind, every });
  }, [depth, wind, every]);
  return (
    <>
      <div ref={layer} aria-hidden="true" className={styles.under} data-snow-field="">
        <canvas ref={snow} />
      </div>
      <div ref={over} aria-hidden="true" className={styles.over}>
        <canvas ref={tint} />
        <canvas ref={feet} />
      </div>
    </>
  );
}
