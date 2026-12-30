"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./bog-bubbles.module.css";
import { parseBogBubblesParams } from "./params";
import { runBogBubbles } from "./run-bog-bubbles";

/**
 * A warm, thick bog of our own runs on from the still's bank under the title, and the letters stand in it a little
 * sunk. Domes of mud swell under a thinning skin and burst from one point; two dragonflies sit on the letters. Hold
 * to blow a bubble, pull a letter out by its strings; the third go is one deep breath of the whole bog. One still
 * with reduced motion. In development `?bogBubbles=off` hides it and `?bogSeed=3` fixes the evening.
 */
export default function BogBubblesLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, every, sink } = parseBogBubblesParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("bogBubbles") === "off") return;
    return runBogBubbles(layer.current, styles.mud, { size, every, sink });
  }, [size, every, sink]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-bog-bubbles="" />;
}
