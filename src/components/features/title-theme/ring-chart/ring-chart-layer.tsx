"use client";

import { useEffect, useRef } from "react";
import { runOwnSurface } from "../instant-photos/own-surface";
import styles from "../instant-photos/own-surface.module.css";
import type { SkinParams } from "../skin-params";
import { RING_CHART } from "./ring-chart";

/** Pirates of the Caribbean, At World's End: a sea chart of rings to turn; when it fits, the green flash runs along the horizon. */
export default function RingChartLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runOwnSurface(layer.current, styles.canvas, RING_CHART) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
