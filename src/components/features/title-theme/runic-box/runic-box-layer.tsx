"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseRunicBoxParams } from "./params";
import { runRunicBox } from "./run-runic-box";
import styles from "./runic-box.module.css";

/**
 * Spider-Man: No Way Home. The box that holds the botched spell: dark bronze, engraved plates in a
 * frame, gold and violet light in its seams. Plates slide toward a pointer; a click unlocks a turn,
 * violet cracks run over the sky, then it clamps shut. With reduced motion it hangs still, glowing.
 */
export default function RunicBoxLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const { size, leak } = parseRunicBoxParams(params);
  useEffect(() => {
    if (!layer.current || !body.current || !halo.current || !box.current || !sky.current) return;
    return runRunicBox({ layer: layer.current, body: body.current, halo: halo.current, box: box.current, sky: sky.current }, { size, leak });
  }, [size, leak]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-runic-box="">
      <canvas ref={sky} className={styles.sky} />
      <div ref={body} className={styles.body}>
        <div className={styles.air}>
          <div ref={halo} className={styles.halo}>
            <div className={styles.glow} />
          </div>
          <canvas ref={box} className={styles.box} />
        </div>
      </div>
    </div>
  );
}
