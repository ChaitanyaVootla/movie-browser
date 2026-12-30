"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./basalt.module.css";
import { parseBasaltParams } from "./params";
import { runBasalt } from "./run-basalt";

/**
 * A coast of our own at the end of the world: hundreds of wet basalt columns grow out of the still's darkness and
 * the title stands on them. Under a hand they sink like huge keys; a blow runs through them in a ring; on the third
 * go the whole field sinks and comes back as one staircase behind the title. One still with reduced motion. In
 * development `?basalt=off` hides it and `?basaltSeed=3` fixes what happens.
 */
export default function BasaltLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, first, every } = parseBasaltParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("basalt") === "off") return;
    return runBasalt(layer.current, styles.coast, { size, first, every });
  }, [size, first, every]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-basalt="" />;
}
