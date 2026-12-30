"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./match-field.module.css";
import { parseMatchFieldParams } from "./params";
import { runMatchField } from "./run-match-field";

/**
 * Hundreds of wooden matches on the dark ground round the title. A click lights one and the fire runs through all of them;
 * a drag draws a line of fire, a fast stroke blows flames out. One still with reduced motion.
 * In development `?matchField=off` hides it and `?matchSeed=3` fixes the crowd.
 */
export default function MatchFieldLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLCanvasElement>(null);
  const { size, crowd, every } = parseMatchFieldParams(params);
  useEffect(() => {
    if (!layer.current || !title.current || devQuery()?.get("matchField") === "off") return;
    return runMatchField(layer.current, title.current, styles.field, { size, crowd, every });
  }, [size, crowd, every]);
  return (
    <>
      <div ref={layer} aria-hidden="true" className={styles.layer} data-match-field="" />
      <div aria-hidden="true" className={styles.title}>
        <canvas ref={title} />
      </div>
    </>
  );
}
