"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./creeping-frost.module.css";
import { parseFrostParams } from "./params";
import { runCreepingFrost } from "./run-creeping-frost";

/**
 * The Winter Soldier. Winter takes the title: real ice grows over the letters and in ferns over the dark
 * beside them. The pointer is a warm hand that melts it, a drag scrapes it off, a blow breaks it into
 * plates, and the third blow lets the cold out over the whole left of the picture.
 */
export default function CreepingFrostLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { cold, every, load } = parseFrostParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runCreepingFrost({ layer: layer.current, canvas: canvas.current, params: { cold, every, load } });
  }, [cold, every, load]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-creeping-frost="">
      <canvas ref={canvas} className={styles.ice} />
    </div>
  );
}
