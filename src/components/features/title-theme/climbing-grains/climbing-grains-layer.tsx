"use client";

import { useEffect, useRef } from "react";
import styles from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { runClimbingGrains } from "./run-climbing-grains";

/**
 * The heap of climbing people in the still goes on to the left: out from under it more of them run along the ground and
 * pile up at the title, black against the same sky. The hand ploughs through them or draws them on; the third click
 * lets them go over the whole title.
 */
export default function ClimbingGrainsLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runClimbingGrains(layer.current) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
