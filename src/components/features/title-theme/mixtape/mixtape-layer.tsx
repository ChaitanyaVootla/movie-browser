"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseMixtapeParams } from "./params";
import { runMixtape } from "./run-mixtape";
import styles from "./mixtape.module.css";

/**
 * Guardians of the Galaxy: Quill's mixtape floating in zero-g beside the title,
 * reels turning at play speed. Scrolling winds the tape (down = fast-forward,
 * up = rewind), the pointer turns it toward itself in 3D, a click or tap on
 * empty space plays / pauses it, and the cassette itself is a link to the album
 * on Spotify (it pops toward you as it opens; `run-mixtape.ts`). The visuals are
 * aria-hidden; the link is not. Loaded with next/dynamic (ssr: false), so none of this is in a route's entry JS. With reduced motion
 * it is one still cassette.
 */
export default function MixtapeLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  // Keyed on the values, so a new params object each render does not restart it.
  const { size, vol, start, roll } = parseMixtapeParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    const section = layer?.closest("section");
    if (!layer || !(section instanceof HTMLElement)) return;
    // Development only: ?mixtape=off leaves it out (the cost check's baseline);
    // ?mixtape=paused starts it paused.
    const q = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search) : null;
    if (q?.get("mixtape") === "off") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return runMixtape({
      layer,
      section,
      article: layer.closest<HTMLElement>("[data-title-theme]"),
      params: { size, vol, start, roll },
      reducedMotion,
      startPaused: q?.get("mixtape") === "paused",
    });
  }, [size, vol, start, roll]);

  return <div ref={layerRef} className={styles.layer} data-mixtape="" />;
}
