"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseStrayShadowsParams } from "./params";
import { runStrayShadows } from "./run-stray-shadows";
import styles from "./stray-shadows.module.css";

/**
 * The old painted wood of the still goes on behind the title, and one lamp on a long cord swings before it: its light
 * runs over the cracks, and the letters throw shadows that do not quite obey. Pull the lamp, or knock on the wood.
 * One still with reduced motion. In development `?stray=off` hides it and `?straySeed=3` fixes what happens.
 */
export default function StrayShadowsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const { sway, every, stray } = parseStrayShadowsParams(params);
  useEffect(() => {
    if (!layer.current || !front.current || devQuery()?.get("stray") === "off") return;
    return runStrayShadows(layer.current, front.current, styles.wall, { sway, every, stray });
  }, [sway, every, stray]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.front} data-stray-shadows="">
      <canvas ref={front} />
    </div>
  );
}
