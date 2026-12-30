"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePortalParams } from "./params";
import styles from "./portal.module.css";
import { runPortal } from "./run-portal";

/**
 * Rick and Morty. The green portal beside the title, drawn like the show: a thick slow
 * swirl in flat greens, a slimy lip that drips. The rim bulges toward the pointer. Click
 * and it slaps shut, splats open somewhere else beside the title and burps out a crystal,
 * a sock or a bolt. With reduced motion it just hangs there, open.
 */
export default function PortalLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const portal = useRef<HTMLCanvasElement>(null);
  const bits = useRef<HTMLCanvasElement>(null);
  const { size, swirl } = parsePortalParams(params);
  useEffect(() => {
    if (!layer.current || !portal.current || !bits.current) return;
    return runPortal({ layer: layer.current, portal: portal.current, bits: bits.current, params: { size, swirl } });
  }, [size, swirl]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-portal="">
      <canvas ref={portal} className={styles.part} />
      <canvas ref={bits} className={styles.part} />
    </div>
  );
}
