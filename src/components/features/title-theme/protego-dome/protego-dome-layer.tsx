"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseProtegoParams } from "./params";
import styles from "./protego-dome.module.css";
import { runProtegoDome } from "./run-protego-dome";

/**
 * Deathly Hallows: Part 2. The shield charm over the title: threads of light climb from the
 * ground, cross, meet at the top and spread into a dome. Touching it sends rings through it.
 * A click brings a spell down there: it flares, a burning hole opens, and it knits itself shut.
 */
export default function ProtegoDomeLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, rest } = parseProtegoParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runProtegoDome({ layer: layer.current, canvas: canvas.current, params: { size, rest } });
  }, [size, rest]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-protego-dome="">
      <canvas ref={canvas} className={styles.part} />
    </div>
  );
}
