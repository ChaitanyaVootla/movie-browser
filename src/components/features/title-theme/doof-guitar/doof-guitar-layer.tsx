"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./doof-guitar.module.css";
import { parseDoofGuitarParams } from "./params";
import { runDoofGuitar } from "./run-doof-guitar";

/**
 * Mad Max: Fury Road, in its own storm. The war party's flame-throwing double-neck hangs over the end of the
 * title, sand on it; the wind drives sand over the ground and the letters, rolls a tumbleweed or a wheel past, and
 * dry lightning lights the storm wall. The guitar fires by itself at uneven times, the wind throws the flame back;
 * a click plays it, a drag strums it, and more playing is more fire. The third go sprays the title shiny and
 * chrome. With reduced motion: one still of it.
 */
export default function DoofGuitarLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const guitar = useRef<HTMLCanvasElement>(null);
  const strings = useRef<HTMLCanvasElement>(null);
  const pilot = useRef<HTMLCanvasElement>(null);
  const cordA = useRef<HTMLCanvasElement>(null);
  const cordB = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const { size, gust, alone } = parseDoofGuitarParams(params);
  useEffect(() => {
    if (!layer.current || !rig.current || !guitar.current || !strings.current || !pilot.current || !cordA.current || !cordB.current || !front.current) return;
    return runDoofGuitar({
      layer: layer.current,
      rig: rig.current,
      guitar: guitar.current,
      strings: strings.current,
      pilot: pilot.current,
      cords: [cordA.current, cordB.current],
      front: front.current,
      params: { size, gust, alone },
    });
  }, [size, gust, alone]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-doof-guitar="">
      <canvas ref={cordA} className={styles.cord} />
      <canvas ref={cordB} className={styles.cord} />
      <div ref={rig} className={styles.rig}>
        <canvas ref={guitar} className={styles.part} />
        <canvas ref={strings} className={styles.part} />
        <canvas ref={pilot} className={styles.pilot} />
      </div>
      <canvas ref={front} className={styles.front} />
    </div>
  );
}
