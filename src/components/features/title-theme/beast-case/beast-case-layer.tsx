"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./beast-case.module.css";
import { parseBeastCaseParams } from "./params";
import { runBeastCase } from "./run-beast-case";

/**
 * Newt's case stands in the wet street of the still and will not stay shut. Press a latch down and it snaps to; a moment later the
 * other one pops, and more gets out each time: claws over the rim, a bill that sniffs at the letters, then the Niffler, who
 * climbs the title and pockets a letter, and once something far too big for the case. Drag the lid and golden light pours out.
 * With reduced motion the case stands ajar with claws over its rim.
 */
export default function BeastCaseLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, hairs, first } = parseBeastCaseParams(params);
  useEffect(() => {
    if (!layer.current) return;
    return runBeastCase({ layer: layer.current, styles: { stage: styles.stage ?? "", glow: styles.glow ?? "" }, params: { size, hairs, first } });
  }, [size, hairs, first]);
  // Only the measure of the hero: what is seen lies between the photograph and the words (see the runner).
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-beast-case="" />;
}
