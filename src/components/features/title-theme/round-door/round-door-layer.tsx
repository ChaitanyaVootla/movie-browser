"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseRoundDoorParams } from "./params";
import styles from "./round-door.module.css";
import { runRoundDoor } from "./run-round-door";

/**
 * The Hobbit: the still's own hillside grows on to the left, blade by blade, over a round oak door and under the title.
 * Wind waves run through the grass, the hand parts it, the brass knob drags the heavy door open and firelight falls out.
 * The third go makes the whole hill bloom, from the door outwards.
 */
export default function RoundDoorLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLCanvasElement>(null);
  const { first, size, open } = parseRoundDoorParams(params);
  useEffect(() => {
    if (!layer.current || !before.current) return;
    return runRoundDoor({ layer: layer.current, before: before.current, params: { first, size, open } });
  }, [first, size, open]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-round-door="">
      <canvas ref={before} className={styles.before} />
    </div>
  );
}
