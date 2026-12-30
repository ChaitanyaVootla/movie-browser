"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./compound-v.module.css";
import { parseCompoundVParams } from "./params";
import { runCompoundV } from "./run-compound-v";

/**
 * The Boys. A vial of glowing blue liquid beside the logo: greasy glass, a crimped cap,
 * a label somebody tore off. The liquid leans towards the pointer and brightens. A click
 * makes Homelander look: two red lines rake the ground from far off and stop just short,
 * the vial rattles, the scorch cools. With reduced motion it only stands there.
 */
export default function CompoundVLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, eyeX, eyeY } = parseCompoundVParams(params);
  useEffect(() => {
    const root = layer.current;
    if (!root) return;
    const canvas = (name: string) => Array.from(root.querySelectorAll<HTMLCanvasElement>(`canvas[data-part="${name}"]`));
    const box = (name: string) => Array.from(root.querySelectorAll<HTMLElement>(`span[data-part="${name}"]`));
    const [vial, pool, hot, ember, char, sparks] = ["vial", "pool", "hot", "ember", "char", "sparks"].map((n) => canvas(n)[0]);
    const [halo, window, slab, glare, stare] = ["halo", "window", "slab", "glare", "stare"].map((n) => box(n)[0]);
    return runCompoundV({ layer: root, vial, pool, hot, ember, char, sparks, halo, window, slab, glare, stare, smoke: canvas("smoke"), beams: box("beam"), params: { size, eyeX, eyeY } });
  }, [size, eyeX, eyeY]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-compound-v="">
      <span data-part="halo" className={`${styles.part} ${styles.halo}`} />
      <canvas data-part="pool" className={styles.part} />
      <span data-part="window" className={`${styles.part} ${styles.window}`}>
        <span data-part="slab" className={styles.part}>
          <canvas data-part="char" className={`${styles.part} ${styles.scorch}`} />
          <canvas data-part="ember" className={`${styles.part} ${styles.scorch}`} />
          <canvas data-part="hot" className={`${styles.part} ${styles.scorch}`} />
        </span>
      </span>
      <canvas data-part="smoke" className={`${styles.part} ${styles.smoke}`} />
      <canvas data-part="smoke" className={`${styles.part} ${styles.smoke}`} />
      <span data-part="glare" className={`${styles.part} ${styles.glare}`} />
      <span data-part="beam" className={`${styles.part} ${styles.beam}`} />
      <span data-part="beam" className={`${styles.part} ${styles.beam}`} />
      <span data-part="stare" className={`${styles.part} ${styles.stare}`} />
      <canvas data-part="sparks" className={styles.part} />
      <canvas data-part="vial" className={`${styles.part} ${styles.vial}`} />
    </div>
  );
}
