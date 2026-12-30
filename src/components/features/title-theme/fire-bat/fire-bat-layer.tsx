"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./fire-bat.module.css";
import { parseFireBatParams } from "./params";
import { runFireBat } from "./run-fire-bat";

/**
 * The Dark Knight Rises: the hole the towers leave in the sky is a bat, and it is dark until somebody
 * lights it. A burning flare lies on the title over a trail of fuel; carry it, throw it or click, and
 * the fire runs into the photograph and the bat goes up over Gotham. With reduced motion the still
 * burns as it was shot and the flare lies by the title.
 */
export default function FireBatLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { sparks, alone } = parseFireBatParams(params);
  useEffect(() => {
    if (!layer.current) return;
    return runFireBat(layer.current, styles.front, { sparks, alone });
  }, [sparks, alone]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-fire-bat="" />;
}
