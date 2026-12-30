"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parseTesseractParams } from "./params";
import { runTesseract } from "./run-tesseract";
import styles from "./tesseract.module.css";

/**
 * A great cube of clear glass with a cold light inside hangs beside the title, and round it space has torn open: stars
 * and far gas show behind the letters. Its light stands in the haze and turns when it is turned; the hand tears the
 * picture further, and it heals; the third click opens cube and dark side for two seconds. One still with reduced motion.
 * In development `?tesseract=off` hides it and `?tesseractSeed=3` fixes its choices.
 */
export default function TesseractLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, energy, seed } = parseTesseractParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("tesseract") === "off") return;
    return runTesseract(layer.current, styles.canvas, { size, energy, seed });
  }, [size, energy, seed]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-tesseract="" />;
}
