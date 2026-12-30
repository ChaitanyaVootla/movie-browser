"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./ash-bat.module.css";
import { parseAshBatParams } from "./params";
import { runAshBat } from "./run-ash-bat";

/**
 * Inglourious Basterds: we lie on the forest floor, and an old ash bat lies on the title. Left alone it
 * knocks, tok, tok, tok, nearer and harder each time, and the letters hop. Click, or pull it back and let
 * go, and it swings: the title goes out over the trees and comes down again. With reduced motion it only lies there.
 */
export default function AshBatLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, quiet, rounds } = parseAshBatParams(params);
  useEffect(() => {
    if (!layer.current) return;
    return runAshBat(layer.current, styles.stage, { size, quiet, rounds });
  }, [size, quiet, rounds]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-ash-bat="" />;
}
