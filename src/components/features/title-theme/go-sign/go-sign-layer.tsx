"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./go-sign.module.css";
import { parseGoSignParams } from "./params";
import { runGoSign } from "./run-go-sign";

/**
 * Joker. The closing-down sign Arthur twirls on the street corner: a warped, kicked,
 * hand-painted card on a stick, leaning on the last letter. The pointer sets it
 * wobbling. A click twirls it, twice about and once head over heels; now and then it
 * slips and lands crooked. Old newspaper blows past below. With reduced motion it leans still.
 */
export default function GoSignLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLCanvasElement>(null);
  const news = useRef<HTMLCanvasElement>(null);
  const { size, paper, slip } = parseGoSignParams(params);
  useEffect(() => {
    if (!layer.current || !sign.current || !news.current) return;
    return runGoSign({ layer: layer.current, sign: sign.current, news: news.current, params: { size, paper, slip } });
  }, [size, paper, slip]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-go-sign="">
      <canvas ref={news} className={`${styles.part} ${styles.news}`} />
      <canvas ref={sign} className={styles.part} />
    </div>
  );
}
