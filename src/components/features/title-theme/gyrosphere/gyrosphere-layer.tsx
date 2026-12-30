"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./gyrosphere.module.css";
import { parseGyrosphereParams } from "./params";
import { runGyrosphere } from "./run-gyrosphere";

/**
 * Jurassic World. One of the park's glass balls, empty, its lamp still on, in the wet
 * grass beside the badge. The glass rolls and the cabin stays level inside it. The
 * pointer pushes it along; a click is something big hitting it: the glass stars, the
 * lamp flickers, it rolls off hard and comes back, and the crack heals. Now and then
 * a drop runs down it. With reduced motion it just stands there.
 */
export default function GyrosphereLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const grass = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLCanvasElement>(null);
  const cabin = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const splash = useRef<HTMLCanvasElement>(null);
  const { size, drop } = parseGyrosphereParams(params);
  useEffect(() => {
    if (!layer.current || !grass.current || !shadow.current || !cabin.current || !glass.current || !front.current || !splash.current) return;
    return runGyrosphere({ layer: layer.current, grass: grass.current, shadow: shadow.current, cabin: cabin.current, glass: glass.current, front: front.current, splash: splash.current, params: { size, drop } });
  }, [size, drop]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-gyrosphere="">
      <canvas ref={grass} className={styles.part} />
      <canvas ref={shadow} className={styles.moving} />
      <canvas ref={cabin} className={styles.moving} />
      <canvas ref={glass} className={styles.moving} />
      <canvas ref={front} className={styles.part} />
      <canvas ref={splash} className={styles.part} />
    </div>
  );
}
