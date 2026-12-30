"use client";

import { useEffect, useRef } from "react";
import styles from "./bodies.module.css";
import { runBodies, type HostSpec } from "./host";

/** The one element such a prop puts into the hero. `spec` must be a constant of its module. */
export function BodiesLayer({ spec }: { spec: HostSpec }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runBodies(layer.current, styles.canvas, spec) : undefined), [spec]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
