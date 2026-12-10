"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseCompassParams } from "./params";
import { runCompass } from "./run-compass";
import styles from "./compass.module.css";

/**
 * Pirates of the Caribbean: The Curse of the Black Pearl. Jack's compass lies
 * open in the seam beside the logo, the one that does not point north: its
 * needle hunts, overshoots and settles on what you want most. The pointer (or
 * the last touch), a real control you rest on (the glass catches a glint), and
 * when left alone, the Black Pearl in the picture. A click or tap on it closes
 * the lid gently and it reopens swinging; scrolling heels the box like a deck
 * (`run-compass.ts`). Loaded with next/dynamic (ssr: false). With reduced
 * motion it is one still: lid open, needle on the ship.
 */
export default function CompassLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const needleShadowRef = useRef<HTMLCanvasElement>(null);
  const needleRef = useRef<HTMLCanvasElement>(null);
  const domeRef = useRef<HTMLCanvasElement>(null);
  const glintRef = useRef<HTMLCanvasElement>(null);
  const shadeRef = useRef<HTMLCanvasElement>(null);
  const edgeFrontRef = useRef<HTMLCanvasElement>(null);
  const edgeSideRef = useRef<HTMLCanvasElement>(null);
  const lidInsideRef = useRef<HTMLCanvasElement>(null);
  const lidOutsideRef = useRef<HTMLCanvasElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, damping, swing, wantX, wantY, wear } = parseCompassParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const anchor = anchorRef.current;
    const base = baseRef.current;
    const needleShadow = needleShadowRef.current;
    const needle = needleRef.current;
    const dome = domeRef.current;
    const glint = glintRef.current;
    const shade = shadeRef.current;
    const lidEdgeFront = edgeFrontRef.current;
    const lidEdgeSide = edgeSideRef.current;
    const lidInside = lidInsideRef.current;
    const lidOutside = lidOutsideRef.current;
    const section = layer?.closest("section");
    if (
      !layer ||
      !anchor ||
      !base ||
      !needleShadow ||
      !needle ||
      !dome ||
      !glint ||
      !shade ||
      !lidEdgeFront ||
      !lidEdgeSide ||
      !lidInside ||
      !lidOutside ||
      !(section instanceof HTMLElement)
    )
      return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Development only: ?compass=off leaves it out (the cost check's baseline);
    // ?compassSeed=N replays one sequence of wanderings.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("compass") === "off") return;
    const seed = q?.get("compassSeed");
    return runCompass({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      anchor,
      base,
      needleShadow,
      needle,
      dome,
      glint,
      shade,
      lidEdgeFront,
      lidEdgeSide,
      lidInside,
      lidOutside,
      params: { size, damping, swing, wantX, wantY, wear },
      reducedMotion,
      seed: seed ? Number(seed) : undefined,
    });
  }, [size, damping, swing, wantX, wantY, wear]);

  const part = styles.part;
  return (
    <div ref={layerRef} aria-hidden="true" className={styles.layer} data-compass="">
      <div ref={anchorRef} className={styles.anchor}>
        <canvas ref={baseRef} className={part} />
        <canvas ref={needleShadowRef} className={`${part} ${styles.moving}`} />
        <canvas ref={needleRef} className={`${part} ${styles.moving}`} />
        <canvas ref={domeRef} className={part} />
        <canvas ref={glintRef} className={`${part} ${styles.glint}`} />
        <canvas ref={shadeRef} className={`${part} ${styles.shade}`} />
        <canvas ref={edgeFrontRef} className={part} />
        <canvas ref={edgeSideRef} className={part} />
        <canvas ref={lidInsideRef} className={part} />
        <canvas ref={lidOutsideRef} className={part} />
      </div>
    </div>
  );
}
