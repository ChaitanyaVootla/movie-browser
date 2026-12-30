"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./coco-guitar.module.css";
import { parseCocoGuitarParams } from "./params";
import { runCocoGuitar } from "./run-coco-guitar";

/**
 * Coco. The white skull guitar leans by the title with fallen marigold petals at its
 * foot. A pointer drawn across the strings plucks the ones it crosses; a click strums
 * all six, light wells up in the sound hole and the petals lift and glow, then rock
 * down again. With reduced motion it leans still.
 */
export default function CocoGuitarLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const wood = useRef<HTMLCanvasElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const strings = useRef<HTMLCanvasElement>(null);
  const petals = useRef<HTMLCanvasElement>(null);
  const { size, petals: count } = parseCocoGuitarParams(params);
  useEffect(() => {
    if (!layer.current || !body.current || !wood.current || !hole.current || !strings.current || !petals.current) return;
    return runCocoGuitar({
      layer: layer.current,
      body: body.current,
      wood: wood.current,
      hole: hole.current,
      strings: strings.current,
      petals: petals.current,
      params: { size, petals: count },
    });
  }, [size, count]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-coco-guitar="">
      <div ref={body} className={styles.body}>
        <canvas ref={wood} className={styles.part} />
        <div ref={hole} className={styles.hole} />
        <canvas ref={strings} className={styles.part} />
      </div>
      <canvas ref={petals} className={styles.part} />
    </div>
  );
}
