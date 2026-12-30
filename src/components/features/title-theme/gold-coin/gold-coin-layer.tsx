"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./gold-coin.module.css";
import { parseGoldCoinParams } from "./params";
import { runGoldCoin } from "./run-gold-coin";

/**
 * John Wick. A heavy gold coin worn by many pockets on wet black stone beside the
 * title, in the light of a wet street at night. The rim gives under the pointer and the light
 * runs over the relief. A click throws it: it lands on its rim, runs round lower and
 * faster, and stops dead with the other face up. The relief is ours: a dog, and a pencil.
 * With reduced motion it lies there.
 */
export default function GoldCoinLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const { size, settle } = parseGoldCoinParams(params);
  useEffect(() => {
    if (!layer.current || !view.current) return;
    return runGoldCoin({ layer: layer.current, view: view.current, params: { size, settle } });
  }, [size, settle]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-gold-coin="">
      <canvas ref={view} className={styles.view} />
    </div>
  );
}
