"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./letter-wheels.module.css";
import { parseLetterWheelsParams } from "./params";
import { runLetterWheels } from "./run-letter-wheels";

/**
 * The title stands on a wall of heavy letter drums, our own machine, that runs behind the man in the still. The drums
 * run and stop one after the other until the scramble is the title. A drum turns with the hand and runs on, a sweep
 * takes a whole row, a click starts one and the next ones carry over; the third go runs the whole wall. One still with
 * reduced motion. In development `?letterWheels=off` hides it and `?wheelSeed=3` fixes the cipher.
 */
export default function LetterWheelsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, lamp } = parseLetterWheelsParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("letterWheels") === "off") return;
    return runLetterWheels(layer.current, styles.wall, { every, lamp });
  }, [every, lamp]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-letter-wheels="" />;
}
