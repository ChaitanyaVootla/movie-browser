"use client";

import dynamic from "next/dynamic";
import type { Light } from "@/lib/title-fx/catalog";
import type { LayerSettings } from "@/lib/title-looks/types";
import styles from "../light.module.css";

// The engine loads after the page, only where a title has a light, so it
// never sits in any route's entry JS (performance.md item 15).
const LightCanvas = dynamic(() => import("./light-canvas"), { ssr: false });

/**
 * The LIGHT layer (every light except "caustics", which is water/).
 * `backdropSrc`: optional CORS-enabled backdrop URL; god rays, the flare and
 * the low sun then start at the picture's brightest spot.
 * `settings`: a title look's layer settings (intensity, speed, scale, color,
 * seed); undefined = today's tuning, intensity 0 = nothing drawn.
 */
export function LightLayer({
  kind,
  backdropSrc,
  settings,
}: {
  kind: Exclude<Light, "caustics">;
  backdropSrc?: string | null;
  settings?: LayerSettings;
}) {
  return (
    <div className={styles.fx} data-fx-light={kind}>
      <LightCanvas kind={kind} backdropSrc={backdropSrc} settings={settings} />
    </div>
  );
}
