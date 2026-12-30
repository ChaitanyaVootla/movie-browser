"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseZuneParams } from "./params";
import { runZune } from "./run-zune";
import styles from "./zune.module.css";

/**
 * Guardians of the Galaxy Vol. 2. The brown music player from the end of the film, in our own
 * drawing and without a brand mark, hangs weightless beside the title, a song running on its
 * screen, its earbuds trailing on the cable. A passing pointer turns it and it bobs away, the
 * cable lagging; a click is the next song: it slides over the screen in a new colour and the beat
 * runs down the cable into the buds; scrolling runs the song list. With reduced motion it hangs still.
 */
export default function ZuneLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLCanvasElement>(null);
  const cable = useRef<HTMLCanvasElement>(null);
  const { size, drift } = parseZuneParams(params);
  useEffect(() => {
    if (!layer.current || !player.current || !cable.current) return;
    return runZune({ layer: layer.current, player: player.current, cable: cable.current, params: { size, drift } });
  }, [size, drift]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-zune="">
      <canvas ref={cable} className={styles.cable} />
      <canvas ref={player} className={styles.player} />
    </div>
  );
}
