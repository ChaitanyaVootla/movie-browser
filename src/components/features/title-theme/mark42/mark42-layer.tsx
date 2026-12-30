"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./mark42.module.css";
import { parseMark42Params } from "./params";
import { runMark42 } from "./run-mark42";

/**
 * Iron Man 3. A worn gauntlet built from loose plates, standing in a little snow
 * beside the title. The plates arrive out of the picture and lock on; a badly seated
 * one lifts now and then, and they strain toward the pointer. A click blows it apart;
 * it puts itself together again, the last plate late and hard. With reduced motion it stands.
 */
export default function Mark42Layer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLCanvasElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const snow = useRef<HTMLCanvasElement>(null);
  const { size, tick } = parseMark42Params(params);
  useEffect(() => {
    if (!layer.current || !hand.current || !light.current || !snow.current) return;
    return runMark42({ layer: layer.current, hand: hand.current, light: light.current, snow: snow.current, params: { size, tick } });
  }, [size, tick]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-mark42="">
      <canvas ref={hand} className={styles.part} />
      <canvas ref={snow} className={styles.part} />
      <canvas ref={light} className={styles.part} />
    </div>
  );
}
