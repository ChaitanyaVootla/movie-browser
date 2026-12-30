"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./bat-swarm.module.css";
import { parseBatSwarmParams } from "./params";
import { runBatSwarm } from "./run-bat-swarm";

/**
 * Batman Begins. The swarm his cape is breaking up into is alive: bats cross the dark and hang under the title, follow the
 * hand, gather round it when it is held and burst when it lets go. A click brings the whole cape out, round the title, and
 * back. With reduced motion they hang and fly in one still picture.
 */
export default function BatSwarmLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { size, swarm, roost } = parseBatSwarmParams(params);
  useEffect(() => {
    if (!layer.current || !canvas.current) return;
    return runBatSwarm({ layer: layer.current, canvas: canvas.current, params: { size, swarm, roost } });
  }, [size, swarm, roost]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-bat-swarm="">
      <canvas ref={canvas} className={styles.swarm} />
    </div>
  );
}
