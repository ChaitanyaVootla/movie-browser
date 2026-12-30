"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./chalkboard.module.css";
import { parseChalkboardParams } from "./params";
import { runChalkboard } from "./run-chalkboard";

/**
 * The Simpsons. The school board from the opening gag hangs on the living room wall
 * beside the title, and a stick of chalk writes one line (ours) over and over. A
 * pointer smudges it and the chalk goes over it again; a click wipes the board and
 * the next line begins. With reduced motion the board hangs there, full.
 */
export default function ChalkboardLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const wood = useRef<HTMLCanvasElement>(null);
  const chalk = useRef<HTMLCanvasElement>(null);
  const eraser = useRef<HTMLCanvasElement>(null);
  const stick = useRef<HTMLCanvasElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const { size, line } = parseChalkboardParams(params);
  useEffect(() => {
    if (!layer.current || !board.current || !wood.current || !chalk.current || !eraser.current || !stick.current || !dust.current) return;
    return runChalkboard({
      layer: layer.current,
      board: board.current,
      wood: wood.current,
      chalk: chalk.current,
      eraser: eraser.current,
      stick: stick.current,
      dust: dust.current,
      params: { size, line },
    });
  }, [size, line]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-chalkboard="">
      <div ref={board} className={styles.board}>
        <canvas ref={wood} className={styles.part} />
        <canvas ref={chalk} className={styles.part} />
        <canvas ref={dust} className={styles.part} />
        <canvas ref={eraser} className={styles.moving} />
        <canvas ref={stick} className={styles.moving} />
      </div>
    </div>
  );
}
