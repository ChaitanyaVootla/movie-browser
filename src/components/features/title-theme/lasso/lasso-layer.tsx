"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./lasso.module.css";
import { parseLassoParams } from "./params";
import { runLasso } from "./run-lasso";

type Name = "light" | "flash" | "glow" | "coilGlow" | "coilCord" | "coilLight" | "rope" | "hitch" | "hitchLight";

/**
 * Wonder Woman (2017): the golden lasso. A worn braided cord with a low light of its own,
 * tied to the last letter, the rest of it coiled at the knot, its other end held by somebody
 * above the frame. The wind moves it; a hand drags the slack along. A click: it is pulled
 * straight, a light runs up its length and shakes gold dust loose, and it is let go. With
 * reduced motion it just hangs.
 */
export default function LassoLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const coil = useRef<HTMLDivElement>(null);
  const canvases = useRef<Partial<Record<Name, HTMLCanvasElement | null>>>({});
  const { size, slack, cap } = parseLassoParams(params);
  useEffect(() => {
    const { light, flash, glow, coilGlow, coilCord, coilLight, rope, hitch, hitchLight } = canvases.current;
    if (!layer.current || !coil.current || !light || !flash || !glow || !coilGlow || !coilCord || !coilLight || !rope || !hitch || !hitchLight) return;
    return runLasso({ layer: layer.current, coil: coil.current, light, flash, glow, coilGlow, coilCord, coilLight, rope, hitch, hitchLight, params: { size, slack, cap } });
  }, [size, slack, cap]);
  const canvas = (name: Name, look = styles.part) => (
    <canvas
      ref={(el) => {
        canvases.current[name] = el;
      }}
      className={look}
    />
  );
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-lasso="">
      {canvas("light", styles.breathe)}
      {canvas("flash", styles.lit)}
      {canvas("glow", styles.breathe)}
      <div ref={coil} className={styles.coil}>
        {canvas("coilGlow", styles.breathe)}
        {canvas("coilCord")}
        {canvas("coilLight", styles.lit)}
      </div>
      {canvas("rope")}
      {canvas("hitch")}
      {canvas("hitchLight", styles.lit)}
    </div>
  );
}
