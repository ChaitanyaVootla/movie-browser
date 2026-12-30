"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./leaf-spiral.module.css";
import { runLeafSpiral } from "./run-leaf-spiral";

/**
 * Naruto Shippuden: wind that only its leaves make visible streams over the title and winds itself into a
 * turning ball with light in its middle. It comes to the hand, spins faster the faster the hand circles, and
 * can be thrown. The third click opens it into one great spiral behind the runner.
 */
export default function LeafSpiralLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runLeafSpiral(layer.current, styles.canvas) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
