"use client";

import { useEffect, useRef } from "react";
import styles from "../surface/surface.module.css";
import { runMesh, type MeshSpec } from "./run-mesh";

/** The one element a mesh prop puts into the hero. `spec` must be a constant of its module. */
export function MeshLayer({ spec }: { spec: MeshSpec }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runMesh(layer.current, spec) : undefined), [spec]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
