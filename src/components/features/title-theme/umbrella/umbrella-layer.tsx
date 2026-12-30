"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseUmbrellaParams } from "./params";
import { runUmbrella } from "./run-umbrella";
import styles from "./umbrella.module.css";

const DRIPS = [0, 1, 2, 3, 4];

/**
 * The Umbrella Academy. A worn black umbrella stands open on its crook beside the
 * title in the downpour: rain breaks on the cloth, runs to the rib tips and drips, and
 * it is dry underneath. It leans over the pointer to keep it dry; a click snaps it shut,
 * then open with a spin that flings a wheel of water. One rib is bent, one panel mended.
 * The falling water is CSS only. With reduced motion it stands in still rain.
 */
export default function UmbrellaLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canopy = useRef<HTMLCanvasElement>(null);
  const puddle = useRef<HTMLCanvasElement>(null);
  const spray = useRef<HTMLCanvasElement>(null);
  const rain = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const drips = useRef<(HTMLDivElement | null)[]>([]);
  const { size, gust } = parseUmbrellaParams(params);
  useEffect(() => {
    if (!layer.current || !canopy.current || !puddle.current || !spray.current || !rain.current || !rig.current) return;
    return runUmbrella({
      layer: layer.current,
      canopy: canopy.current,
      puddle: puddle.current,
      spray: spray.current,
      rain: rain.current,
      rig: rig.current,
      drips: drips.current.filter((d): d is HTMLDivElement => d !== null),
      params: { size, gust },
    });
  }, [size, gust]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-umbrella="">
      <div ref={rain} className={styles.rain}>
        <div className={styles.near} />
        <div className={styles.far} />
      </div>
      <canvas ref={puddle} className={styles.part} />
      {DRIPS.map((i) => (
        <div key={i} className={styles.drip} ref={(el) => { drips.current[i] = el; }}>
          <i />
        </div>
      ))}
      <canvas ref={canopy} className={styles.moving} />
      <div ref={rig} className={styles.rig}>
        <canvas />
        <canvas />
        <canvas />
      </div>
      <canvas ref={spray} className={styles.part} />
    </div>
  );
}
