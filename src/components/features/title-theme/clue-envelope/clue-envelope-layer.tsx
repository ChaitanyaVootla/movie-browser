"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./clue-envelope.module.css";
import { parseEnvelopeParams } from "./params";
import { runClueEnvelope } from "./run-clue-envelope";

/**
 * Gone Girl. The anniversary treasure hunt: a pale blue envelope leaning on the
 * title, CLUE ONE in neat pen on its flap, sugar from the storm on its edge. The
 * pointer lifts a corner; a click opens it and a card slides out with one line in
 * her hand; the next click puts it away and opens CLUE TWO, then THREE. With
 * reduced motion it stays shut.
 */
export default function ClueEnvelopeLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const flapIn = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLCanvasElement>(null);
  const pocket = useRef<HTMLCanvasElement>(null);
  const flapOut = useRef<HTMLCanvasElement>(null);
  const sugar = useRef<HTMLCanvasElement>(null);
  const foot = useRef<HTMLCanvasElement>(null);
  const grains = useRef<HTMLCanvasElement>(null);
  const { size, stay } = parseEnvelopeParams(params);
  useEffect(() => {
    if (!layer.current || !body.current || !back.current || !flapIn.current || !card.current || !pocket.current || !flapOut.current || !sugar.current || !foot.current || !grains.current) return;
    return runClueEnvelope({
      layer: layer.current,
      body: body.current,
      sheets: { back: back.current, flapIn: flapIn.current, card: card.current, pocket: pocket.current, flapOut: flapOut.current },
      sugar: sugar.current,
      foot: foot.current,
      grains: grains.current,
      params: { size, stay },
    });
  }, [size, stay]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-clue-envelope="">
      <canvas ref={foot} className={styles.part} />
      <div ref={body} className={styles.body}>
        <canvas ref={back} className={styles.part} />
        <canvas ref={flapIn} className={styles.moving} />
        <canvas ref={card} className={styles.moving} />
        <canvas ref={pocket} className={styles.part} />
        <canvas ref={flapOut} className={styles.moving} />
        <canvas ref={sugar} className={styles.sugar} />
      </div>
      <canvas ref={grains} className={styles.part} />
    </div>
  );
}
