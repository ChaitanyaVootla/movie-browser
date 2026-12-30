"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./knitwork.module.css";
import { parseKnitworkParams } from "./params";
import { runKnitwork } from "./run-knitwork";

/**
 * The title is knitted from thick wool, stitch by stitch in the logo's own outline, and one end is loose. Pulled, the
 * rows open one after another and the curly yarn piles up beside the letters; let go, it knits itself again. A click
 * presses a letter like a cushion; the third go winds the whole title into a ball that rolls to the edge and back. One
 * still with reduced motion. In development `?knitwork=off` hides it and `?knitworkSeed=3` fixes the day.
 */
export default function KnitworkLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, loose } = parseKnitworkParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("knitwork") === "off") return;
    return runKnitwork(layer.current, { wool: styles.wool, sky: styles.sky }, { every, loose });
  }, [every, loose]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-knitwork="" />;
}
