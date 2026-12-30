"use client";

import { useEffect, useRef } from "react";
import { runSurface } from "../kit/surface/run-surface";
import styles from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { watchPointer } from "./pointer";
import { beardedAxe } from "./bearded-axe";

/** Vikings: a bearded axe in an old oak beam. */
export default function BeardedAxeLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const [pointer, forget] = watchPointer(el);
    const stop = runSurface(el, beardedAxe(pointer));
    return () => {
      stop();
      forget();
    };
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
