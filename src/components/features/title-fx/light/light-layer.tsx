"use client";

import dynamic from "next/dynamic";
import type { Light } from "@/lib/title-fx/catalog";
import styles from "../light.module.css";

// The engine loads after the page, only where a title has a light, so it
// never sits in any route's entry JS (performance.md item 15).
const LightCanvas = dynamic(() => import("./light-canvas"), { ssr: false });

/**
 * The LIGHT layer (every light except "caustics", which is water/).
 * `backdropSrc`: optional CORS-enabled backdrop URL; god rays, the flare and
 * the low sun then start at the picture's brightest spot.
 */
export function LightLayer({ kind, backdropSrc }: { kind: Exclude<Light, "caustics">; backdropSrc?: string | null }) {
  return (
    <div className={styles.fx} data-fx-light={kind}>
      <LightCanvas kind={kind} backdropSrc={backdropSrc} />
    </div>
  );
}
