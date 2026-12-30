"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseStarSaberParams } from "./params";
import { runStarSaber } from "./run-star-saber";
import styles from "./star-saber.module.css";

/**
 * A blade of light for Star Wars, with a hilt of our own: it wakes on the dark rock in front of the painting, lights the land and the
 * title, and goes where the visitor's hand goes. It cuts glowing lines that cool; a click slashes, the next one crosses it, the third
 * throws it round behind the title. A click on the hilt switches it off. One still with reduced motion.
 * In development `?starSaber=off` hides it and `?own=off` stops what it does by itself.
 */
export default function StarSaberLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  const { size, every } = parseStarSaberParams(params);
  useEffect(() => {
    if (!layer.current || !over.current || devQuery()?.get("starSaber") === "off") return;
    return runStarSaber(layer.current, over.current, styles.ground, { size, every });
  }, [size, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-star-saber="">
      <canvas ref={over} />
    </div>
  );
}
