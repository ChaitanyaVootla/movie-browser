"use client";

import { useEffect, useRef } from "react";
import { devQuery, heroOf } from "../kit/hero-dom";
import type { SkinParams } from "../skin-params";
import { parseWheatParams } from "./params";
import { runWheat } from "./run-wheat";
import styles from "./wheat.module.css";

/**
 * Gladiator's wheat: the photograph's own field goes on under the title, and one wind crosses both.
 * It parts for the pointer; a click sends a gust through all of it.
 * In development `?wheat=off` hides it, `?wheatWind=off` stops the gusts that come by themselves and
 * `?wheatSeed=3` plants another field.
 */
export default function WheatLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !heroOf(layer) || devQuery()?.get("wheat") === "off") return;
    return runWheat(layer, styles.front, parseWheatParams(params));
  }, [params]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-wheat="" />;
}
