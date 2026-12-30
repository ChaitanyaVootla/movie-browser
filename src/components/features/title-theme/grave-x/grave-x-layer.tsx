"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./grave-x.module.css";
import { parseGraveXParams } from "./params";
import { runGraveX } from "./run-grave-x";

/**
 * Logan. Two rough branches tied with cord, standing in a heap of stones beside the
 * title. A click: they are pulled up, turned, and set down again as an X; after a while
 * they are put right. The pointer and the mountain wind stir the dry grass and the
 * needles round the stones. With reduced motion it simply stands there.
 */
export default function GraveXLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const { size, stay } = parseGraveXParams(params);
  useEffect(() => {
    if (!layer.current || !back.current || !view.current || !front.current) return;
    return runGraveX({ layer: layer.current, back: back.current, view: view.current, front: front.current, params: { size, stay } });
  }, [size, stay]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-grave-x="">
      <canvas ref={back} className={styles.view} />
      <canvas ref={view} className={styles.view} />
      <canvas ref={front} className={styles.view} />
    </div>
  );
}
