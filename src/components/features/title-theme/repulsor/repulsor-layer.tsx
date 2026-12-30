"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseRepulsorParams } from "./params";
import styles from "./repulsor.module.css";
import { runRepulsor } from "./run-repulsor";

/**
 * Civil War. The shield, scored by three claws, stands braced against the last letter in
 * a little broken concrete. A repulsor's charge gathers at the pointer and lights the metal;
 * a click fires it: the beam splashes off the shield, drives it back and leaves a spot that
 * glows and cools. With reduced motion it stands.
 */
export default function RepulsorLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const shield = useRef<HTMLCanvasElement>(null);
  const rubble = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const { size, tick } = parseRepulsorParams(params);
  useEffect(() => {
    if (!layer.current || !shield.current || !rubble.current || !fx.current || !glow.current) return;
    return runRepulsor({ layer: layer.current, shield: shield.current, rubble: rubble.current, fx: fx.current, glow: glow.current, params: { size, tick } });
  }, [size, tick]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-repulsor="">
      <canvas ref={shield} className={styles.part} />
      <canvas ref={rubble} className={styles.part} />
      <canvas ref={fx} className={styles.part} />
      <canvas ref={glow} className={styles.glow} />
    </div>
  );
}
