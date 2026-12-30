"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSokoviaParams } from "./params";
import { runSokovia } from "./run-sokovia";
import styles from "./sokovia.module.css";

const CRUMBS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * Avengers: Age of Ultron. A torn chunk of Sokovia hanging in the air beside the title: streets,
 * roofs and the church on a ragged root of rock, crumbs always falling into a thin band of dust.
 * It tilts, heavily, towards a pointer; a click sends it lurching upward, shedding rock and dust,
 * before it sinks back. With reduced motion it hangs still.
 */
export default function SokoviaLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const rise = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);
  const rubble = useRef<HTMLCanvasElement>(null);
  const band = useRef<HTMLCanvasElement>(null);
  const crumbs = useRef<HTMLDivElement>(null);
  const { size, dust } = parseSokoviaParams(params);
  useEffect(() => {
    if (!layer.current || !rise.current || !ground.current || !rubble.current || !band.current || !crumbs.current) return;
    return runSokovia({
      layer: layer.current,
      rise: rise.current,
      ground: ground.current,
      rubble: rubble.current,
      band: band.current,
      crumbs: [...crumbs.current.querySelectorAll("canvas")],
      params: { size, dust },
    });
  }, [size, dust]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-sokovia="">
      <canvas ref={rubble} className={styles.rubble} />
      <div ref={crumbs}>
        {CRUMBS.map((i) => (
          <canvas key={i} className={styles.crumb} />
        ))}
      </div>
      <div ref={rise} className={styles.rise}>
        <canvas ref={ground} className={styles.ground} />
      </div>
      <canvas ref={band} className={styles.band} />
    </div>
  );
}
