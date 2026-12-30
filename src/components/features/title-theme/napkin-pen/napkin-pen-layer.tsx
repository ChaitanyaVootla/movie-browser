"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./napkin-pen.module.css";
import { parseNapkinPenParams } from "./params";
import { runNapkinPen } from "./run-napkin-pen";

/**
 * The Wolf of Wall Street. "Sell me this pen": a ballpoint across a bar napkin beside the title, a price already
 * on it. The pen rolls away from a hand near it. A click, and it stands up, strikes the price out, writes one
 * twice as high and signs; the next click takes a fresh napkin. With reduced motion it simply lies there.
 */
export default function NapkinPenLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLCanvasElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLCanvasElement>(null);
  const napkin = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const far = useRef<HTMLCanvasElement>(null);
  const pen = useRef<HTMLCanvasElement>(null);
  const { size } = parseNapkinPenParams(params);
  useEffect(() => {
    if (!layer.current || !table.current || !sheet.current || !shade.current || !napkin.current || !ink.current || !near.current || !far.current || !pen.current) return;
    return runNapkinPen({ layer: layer.current, table: table.current, sheet: sheet.current, shade: shade.current, napkin: napkin.current, ink: ink.current, near: near.current, far: far.current, pen: pen.current, params: { size } });
  }, [size]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-napkin-pen="">
      <canvas ref={table} className={styles.part} />
      <div ref={sheet} className={styles.sheet}>
        <canvas ref={shade} />
        <canvas ref={napkin} />
        <canvas ref={ink} />
      </div>
      <canvas ref={near} className={styles.moves} />
      <canvas ref={far} className={styles.moves} />
      <canvas ref={pen} className={styles.moves} />
    </div>
  );
}
