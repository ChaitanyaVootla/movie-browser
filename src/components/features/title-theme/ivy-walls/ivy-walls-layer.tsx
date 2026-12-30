"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./ivy-walls.module.css";
import { parseIvyWallsParams } from "./params";
import { runIvyWalls } from "./run-ivy-walls";

/**
 * The black walls of the still, made real: old poured concrete as high as the hero, overgrown with ivy, the title on it.
 * Drag pushes a wall, it grinds, dust runs out of the joints; the ivy shakes, tears off under the hand and grows back. A
 * click knocks a crack into it, the second opens a passage, the third lets a whole year run over the walls. One still
 * with reduced motion. In development `?ivyWalls=off` hides it and `?ivySeed=3` fixes what chance does.
 */
export default function IvyWallsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { growth, every } = parseIvyWallsParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("ivyWalls") === "off") return;
    return runIvyWalls(layer.current, styles.maze, { growth, every });
  }, [growth, every]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-ivy-walls="" />;
}
