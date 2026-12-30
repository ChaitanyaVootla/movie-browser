"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseStoneBreachParams } from "./params";
import { runStoneBreach } from "./run-stone-breach";
import styles from "./stone-breach.module.css";

/**
 * The dark side of the picture is the prison wall: big rough blocks, broken open round the man in the rain. Every tap
 * or stroke breaks real pieces out of it and lets the light and the rain behind it through; it closes again stone by
 * stone. The third blow brings the whole wall down. One still with reduced motion.
 * In development `?stoneBreach=off` hides it and `?breachSeed=3` fixes what happens.
 */
export default function StoneBreachLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, first, every, open } = parseStoneBreachParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("stoneBreach") === "off") return;
    return runStoneBreach(layer.current, styles.wall, { size, first, every, open });
  }, [size, first, every, open]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-stone-breach="" />;
}
