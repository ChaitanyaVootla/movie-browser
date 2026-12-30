"use client";

import { useEffect, useRef } from "react";
import { runSurface } from "../kit/surface/run-surface";
import styles from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { watchPointer } from "./pointer";
import { seaChest } from "./sea-chest";

/** Pirates of the Caribbean: Dead Man's Chest: the chest on the beach, and what beats in it. */
export default function SeaChestLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const [pointer, forget] = watchPointer(el);
    const stop = runSurface(el, seaChest(pointer));
    return () => {
      stop();
      forget();
    };
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
