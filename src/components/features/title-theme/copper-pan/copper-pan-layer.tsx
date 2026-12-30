"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./copper-pan.module.css";
import { parseCopperPanParams } from "./params";
import { runCopperPan } from "./run-copper-pan";

/** A heavy copper pan on a small flame at the open window, with vegetables to toss and catch. */
export default function CopperPanLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const { first, every, flick } = parseCopperPanParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    return runCopperPan({ layer, params: { first, every, flick } });
  }, [first, every, flick]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-copper-pan="" />;
}
