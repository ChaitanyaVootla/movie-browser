"use client";

import { useEffect, useRef } from "react";
import styles from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { runMycelium } from "./run-mycelium";

/**
 * The fungus on the still's wall grows on over the title: threads that fork, and shelves on the edges of the letters.
 * The hand tears it off and it comes back from the stumps, first as a white thread.
 */
export default function MyceliumLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runMycelium(layer.current) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
