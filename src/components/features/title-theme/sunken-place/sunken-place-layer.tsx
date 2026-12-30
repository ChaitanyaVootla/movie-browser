"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSunkenPlaceParams } from "./params";
import { runSunkenPlace } from "./run-sunken-place";
import styles from "./sunken-place.module.css";

export default function SunkenPlaceLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const cup = useRef<HTMLCanvasElement>(null);
  const { invite } = parseSunkenPlaceParams(params);
  useEffect(() => {
    if (!layer.current || !cup.current) return;
    return runSunkenPlace({ layer: layer.current, cup: cup.current, params: { invite } });
  }, [invite]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-sunken-place="">
      <canvas ref={cup} className={styles.cup} />
    </div>
  );
}
