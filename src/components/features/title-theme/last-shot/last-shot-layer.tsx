"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./last-shot.module.css";
import { parseLastShotParams } from "./params";
import { runLastShot } from "./run-last-shot";

/**
 * Fight Club, the last shot. No object: the still itself plays. The towers behind the glass burn and
 * are wired; point at any building and its windows flicker, click and that one comes down into its own
 * dust while the two people stand still in front. When nothing is left the film slips in the gate and
 * the city is back. With reduced motion it is the burning still.
 */
export default function LastShotLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const fire = useRef<HTMLDivElement>(null);
  const dust = useRef<HTMLDivElement>(null);
  const letters = useRef<HTMLCanvasElement>(null);
  const { first, fire: burn } = parseLastShotParams(params);
  useEffect(() => {
    if (!layer.current || !fire.current || !dust.current || !letters.current) return;
    return runLastShot({ layer: layer.current, fire: fire.current, dust: dust.current, letters: letters.current, params: { first, fire: burn } });
  }, [first, burn]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-last-shot="">
      <div className={styles.air}>
        <div ref={fire} className={`${styles.wash} ${styles.fire}`} />
        <div ref={dust} className={`${styles.wash} ${styles.dust}`} />
      </div>
      <div className={styles.title}>
        <canvas ref={letters} className={styles.letters} />
      </div>
    </div>
  );
}
