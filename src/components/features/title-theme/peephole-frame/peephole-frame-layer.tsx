"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parsePeepholeParams } from "./params";
import styles from "./peephole-frame.module.css";
import { runPeephole } from "./run-peephole-frame";

/**
 * Friends. The yellow frame round the peephole, crooked on its nail on a patch of the
 * purple door. A passing pointer knocks it askew and it swings; a click is three
 * knocks, and through the lens somebody is in the hallway, each time somebody else.
 * With reduced motion it hangs there, crooked.
 */
export default function PeepholeFrameLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const wood = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLCanvasElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLCanvasElement>(null);
  const bits = useRef<HTMLCanvasElement>(null);
  const { size, visitor } = parsePeepholeParams(params);
  useEffect(() => {
    if (!layer.current || !door.current || !wood.current || !shade.current || !lens.current || !frame.current || !bits.current) return;
    return runPeephole({
      layer: layer.current,
      door: door.current,
      wood: wood.current,
      shade: shade.current,
      lens: lens.current,
      frame: frame.current,
      bits: bits.current,
      params: { size, visitor },
    });
  }, [size, visitor]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-peephole-frame="">
      <div ref={door} className={styles.door}>
        <canvas ref={wood} className={styles.part} />
        <canvas ref={shade} className={styles.part} />
        <canvas ref={lens} className={styles.lens} />
        <canvas ref={frame} className={styles.part} />
        <canvas ref={bits} className={styles.part} />
      </div>
    </div>
  );
}
