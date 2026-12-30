"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSilkMothParams } from "./params";
import { runSilkMoth } from "./run-silk-moth";
import styles from "./silk-moth.module.css";

/**
 * The Silence of the Lambs. A big silk moth has come out of the cocoon at the end of the title. Its wings fill, then it
 * sits on the letters, breathes, sometimes walks on. A slow hand may take it along; a quick one gets the two pale rings
 * on its hind wings. A knock on the title: it warms up, flies round the letters and comes down elsewhere; the second
 * time it comes out towards you; the third time the dark turns out to be full of them.
 */
export default function SilkMothLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const cocoon = useRef<HTMLCanvasElement>(null);
  const moth = useRef<HTMLCanvasElement>(null);
  const { size, stir } = parseSilkMothParams(params);
  useEffect(() => {
    if (!layer.current || !cocoon.current || !moth.current) return;
    return runSilkMoth({ layer: layer.current, cocoon: cocoon.current, canvas: moth.current, params: { size, stir } });
  }, [size, stir]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-silk-moth="">
      <canvas ref={cocoon} className={styles.cocoon} />
      <canvas ref={moth} className={styles.moth} />
    </div>
  );
}
