"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePrideSunriseParams } from "./params";
import styles from "./pride-sunrise.module.css";
import { runPrideSunrise } from "./run-pride-sunrise";

/**
 * The Lion King: the opening shot, played on the still of father and son on Pride Rock. It is dark before dawn and the
 * sun's brow lies on the plain's own horizon. Take it and lift it: it clings, stretches, tears free, and the light runs
 * over the plain, the river, the rock, the two lions and the letters. Let go early and it sinks back. A click raises it
 * all the way. The picture itself is lit again for every height of the sun.
 */
export default function PrideSunriseLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const letters = useRef<HTMLCanvasElement>(null);
  const { first, size } = parsePrideSunriseParams(params);
  useEffect(() => {
    if (!layer.current || !letters.current) return;
    return runPrideSunrise({ layer: layer.current, letters: letters.current, params: { first, size } });
  }, [first, size]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-pride-sunrise="">
      <canvas ref={letters} className={styles.letters} />
    </div>
  );
}
