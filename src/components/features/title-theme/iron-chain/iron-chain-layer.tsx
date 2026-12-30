"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./iron-chain.module.css";
import { parseIronChainParams } from "./params";
import { runIronChain } from "./run-iron-chain";

/**
 * Django Unchained. A forged chain is wound through the title and drawn tight to a
 * stake in the still's own black grass. Pull it until a link gives, or shoot it
 * through with a click: the letters spring free, a gust goes through the grass and
 * the red sky flares behind the two men. The iron can be thrown about; after a
 * while another chain is drawn tight. With reduced motion it hangs still.
 */
export default function IronChainLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const iron = useRef<HTMLCanvasElement>(null);
  const { horizon, size, strength } = parseIronChainParams(params);
  useEffect(() => {
    if (!layer.current || !iron.current) return;
    return runIronChain({ layer: layer.current, canvas: iron.current, params: { horizon, size, strength } });
  }, [horizon, size, strength]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-iron-chain="">
      <canvas ref={iron} className={styles.iron} />
    </div>
  );
}
