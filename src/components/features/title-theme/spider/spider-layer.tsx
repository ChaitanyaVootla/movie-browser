"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseSpiderParams } from "./params";
import { runSpider } from "./run-spider";
import styles from "./spider.module.css";

/**
 * Spider-Man (2002). A living wolf spider sits on the wet glass at the corner of the title, on real jointed legs that
 * stay where they are put. It feels ahead, runs in short dashes and lets itself down on its thread. A hand near it: it
 * freezes, lifts its front legs, then runs, or jumps onto the pointer and hangs there. A click throws a line of silk,
 * the next one it swings on, the third time it spins a web across the corner and the dew settles on it.
 */
export default function SpiderLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const silk = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLCanvasElement>(null);
  const { size, stir } = parseSpiderParams(params);
  useEffect(() => {
    if (!layer.current || !silk.current || !body.current) return;
    return runSpider({ layer: layer.current, silk: silk.current, body: body.current, params: { size, stir } });
  }, [size, stir]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-spider="">
      <canvas ref={silk} className={styles.silk} />
      <canvas ref={body} className={styles.body} />
    </div>
  );
}
