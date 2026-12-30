"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./dark-duct.module.css";
import { parseDarkDuctParams } from "./params";
import { runDarkDuct } from "./run-dark-duct";

/**
 * Alien: the still's corridor goes on under the title as wet black pipes, almost invisible; the pointer is a
 * torch in cold mist, and whatever hung at the edge of its light has just moved. Valves let off steam, a lamp
 * fails and comes back, and once the light goes out something breathes on the glass. Still with reduced motion.
 */
export default function DarkDuctLayer({ params }: { params?: SkinParams }) {
  const room = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const { torch, every } = parseDarkDuctParams(params);
  useEffect(() => {
    if (!room.current || !sign.current) return;
    return runDarkDuct(room.current, sign.current, styles.canvas, { torch, every });
  }, [torch, every]);
  return (
    <>
      <div ref={room} aria-hidden="true" className={styles.room} data-dark-duct="" />
      <div ref={sign} aria-hidden="true" className={styles.sign} />
    </>
  );
}
