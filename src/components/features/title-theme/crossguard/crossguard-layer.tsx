"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./crossguard.module.css";
import { parseCrossguardParams } from "./params";
import { runCrossguard } from "./run-crossguard";

/**
 * The Force Awakens. Kylo Ren's saber standing in the snow beside the title: a crude,
 * cracked hilt and a red blade that will not hold its edge, with two vents. Its light
 * lies on the snow, and the flakes that touch it hiss to steam. It leans at the
 * pointer and spits; a click overloads it until it gutters out and strikes again.
 * With reduced motion it burns, still.
 */
export default function CrossguardLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const aura = useRef<HTMLCanvasElement>(null);
  const saber = useRef<HTMLDivElement>(null);
  const hilt = useRef<HTMLCanvasElement>(null);
  const blade = useRef<HTMLCanvasElement>(null);
  const snow = useRef<HTMLCanvasElement>(null);
  const red = useRef<HTMLCanvasElement>(null);
  const { size, flake } = parseCrossguardParams(params);
  useEffect(() => {
    if (!layer.current || !aura.current || !saber.current || !hilt.current || !blade.current || !snow.current || !red.current) return;
    return runCrossguard({ layer: layer.current, aura: aura.current, saber: saber.current, hilt: hilt.current, blade: blade.current, snow: snow.current, red: red.current, params: { size, flake } });
  }, [size, flake]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-crossguard="">
      <canvas ref={aura} className={styles.light} />
      <div ref={saber} className={styles.saber}>
        <canvas ref={hilt} className={styles.part} />
        <canvas ref={blade} className={styles.part} />
      </div>
      <canvas ref={snow} className={styles.part} />
      <canvas ref={red} className={`${styles.light} ${styles.red}`} />
    </div>
  );
}
