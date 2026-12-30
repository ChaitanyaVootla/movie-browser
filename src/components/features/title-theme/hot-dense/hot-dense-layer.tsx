"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./hot-dense.module.css";
import { parseHotDenseParams } from "./params";
import { runHotDense } from "./run-hot-dense";

/**
 * The Big Bang Theory. The whole universe before it starts: a white-hot point in three orbits, like the logo's atom,
 * hanging in the living room behind the friends. Hold it: the letters, the bookcase and the light are drawn in, the
 * longer the more. Let go: a dark beat, the bang, and a universe that hangs in the room behind the sofa until it falls
 * back. A click does all of that by itself. After a full hold, and every second time, the show's title card follows.
 * While space is bent, the `room` canvas draws the photograph's back wall and the letters itself, over the page's own.
 */
export default function HotDenseLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLCanvasElement>(null);
  const atom = useRef<HTMLCanvasElement>(null);
  const { size, auto } = parseHotDenseParams(params);
  useEffect(() => {
    if (!layer.current || !room.current || !atom.current) return;
    return runHotDense({ layer: layer.current, room: room.current, atom: atom.current, params: { size, auto } });
  }, [size, auto]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-hot-dense="">
      <canvas ref={room} className={styles.room} />
      <canvas ref={atom} className={styles.atom} />
    </div>
  );
}
