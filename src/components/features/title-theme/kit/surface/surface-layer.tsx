"use client";

import { useEffect, useRef } from "react";
import { runSurface, type SurfaceSpec } from "./run-surface";
import styles from "./surface.module.css";

/** The one element a surface prop puts into the hero. `spec` must be a constant of the module, not made while rendering. */
export function SurfaceLayer({ spec }: { spec: SurfaceSpec }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runSurface(layer.current, spec) : undefined), [spec]);
  return <div ref={layer} aria-hidden="true" className={spec.over ? styles.over : styles.layer} />;
}
