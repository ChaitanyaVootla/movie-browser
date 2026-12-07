"use client";

import { useEffect, useId, useMemo, useRef, type CSSProperties } from "react";
import type { Texture } from "@/lib/title-fx/catalog";
import {
  GRAIN_TILE,
  glitchFrame,
  grainTileUrl,
  nextGlitchDelay,
  observeActive,
  seeded,
  supportsBackdropUrlFilter,
} from "@/lib/title-fx/texture/drivers";
import styles from "../texture.module.css";
import {
  ChromaticFilter,
  CrtFilter,
  GlitchFilter,
  GrainFilter,
  HalftoneFilter,
  PaperFilter,
  ROLE,
  VhsFilters,
} from "./film-filters";

/**
 * The image-processing half of the FILM layer, loaded after the page
 * (next/dynamic, ssr:false). Chromium gets SVG backdrop filters; other
 * browsers get the light CSS fallback classes.
 */
export default function FilmLive({ kind }: { kind: Texture }) {
  const rawId = useId();
  const id = `film-${kind}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const live = useMemo(() => supportsBackdropUrlFilter(), []);
  const grainTile = useMemo(() => (live && kind === "grain" ? grainTileUrl() : ""), [live, kind]);

  const layer = useRef<HTMLDivElement>(null);

  // Grain: jump the noise tile's phase ~14 times a second (a new grain each frame).
  useEffect(() => {
    const el = layer.current;
    const img = el?.querySelector(`[data-role="${ROLE.grain}"]`);
    if (!live || kind !== "grain" || !img || !el) return;
    const rand = seeded(42);
    // One noise texel per DEVICE pixel: fine on retina, not 2x2 blobs.
    const size = GRAIN_TILE / Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    img.setAttribute("width", size.toFixed(2));
    img.setAttribute("height", size.toFixed(2));
    let timer: number | undefined;
    const tick = () => {
      img.setAttribute("x", (Math.floor(rand() * GRAIN_TILE) * (size / GRAIN_TILE)).toFixed(2));
      img.setAttribute("y", (Math.floor(rand() * GRAIN_TILE) * (size / GRAIN_TILE)).toFixed(2));
    };
    const stop = observeActive(el, (active) => {
      window.clearInterval(timer);
      timer = active ? window.setInterval(tick, 72) : undefined;
    });
    return () => {
      stop();
      window.clearInterval(timer);
    };
  }, [live, kind]);

  // Chromatic: keep the displacement field the size of the box, radial in px.
  useEffect(() => {
    const el = layer.current;
    if (!live || kind !== "chromatic" || !el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      for (const img of el.querySelectorAll(`[data-role="${ROLE.ramp}"]`)) {
        img.setAttribute("width", String(w));
        img.setAttribute("height", String(h));
      }
      const k = Math.min(1, h / w);
      const aspect = el.querySelector(`[data-role="${ROLE.aspect}"]`);
      aspect?.setAttribute("slope", k.toFixed(4));
      aspect?.setAttribute("intercept", ((1 - k) / 2).toFixed(4));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [live, kind]);

  // Glitch: rare, short bursts. The filter is attached only during a burst, so it costs nothing at rest.
  useEffect(() => {
    const el = layer.current;
    if (!live || kind !== "glitch" || !el) return;
    const floods = [...el.querySelectorAll(`[data-role="${ROLE.flood}"]`)];
    const splitR = el.querySelector(`[data-role="${ROLE.splitR}"]`);
    const splitB = el.querySelector(`[data-role="${ROLE.splitB}"]`);
    const rand = seeded(Date.now() & 0xffff);
    let timer: number | undefined;
    let active = false;
    const clear = () => {
      el.style.backdropFilter = "none";
      for (const f of floods) f.setAttribute("height", "0");
    };
    const frame = () => {
      const g = glitchFrame(rand, floods.length);
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      floods.forEach((f, i) => {
        const s = g.slices[i];
        if (!s) {
          f.setAttribute("height", "0");
          return;
        }
        f.setAttribute("y", String(Math.round(s.y * h)));
        f.setAttribute("width", String(w * 4));
        f.setAttribute("height", String(Math.max(2, Math.round(s.h * h))));
        f.setAttribute("flood-color", `rgb(${s.r},128,128)`);
      });
      splitR?.setAttribute("dx", g.split.toFixed(2));
      splitB?.setAttribute("dx", (-g.split).toFixed(2));
      el.style.backdropFilter = `url(#${id})`;
    };
    const burst = (framesLeft: number) => {
      if (!active) return;
      if (framesLeft <= 0) {
        clear();
        timer = window.setTimeout(() => burst(2 + Math.floor(rand() * 4)), nextGlitchDelay(rand));
        return;
      }
      frame();
      timer = window.setTimeout(() => burst(framesLeft - 1), 40 + rand() * 60);
    };
    const stop = observeActive(el, (on) => {
      active = on;
      window.clearTimeout(timer);
      clear();
      if (on) timer = window.setTimeout(() => burst(3), 1800 + rand() * 2500);
    });
    return () => {
      active = false;
      stop();
      window.clearTimeout(timer);
    };
  }, [live, kind, id]);

  const url = (suffix = ""): CSSProperties | undefined =>
    live ? { backdropFilter: `url(#${id}${suffix})`, WebkitBackdropFilter: `url(#${id}${suffix})` } : undefined;

  return (
    <div ref={layer} className={`${styles.live} ${live ? styles.on : styles.fallback}`} data-film-live={live ? "filter" : "css"}>
      {live ? (
        <svg className={styles.defs} width="0" height="0" aria-hidden="true" focusable="false">
          {kind === "grain" ? <GrainFilter id={id} grainTile={grainTile} /> : null}
          {kind === "vhs" ? <VhsFilters id={id} /> : null}
          {kind === "crt" ? <CrtFilter id={id} /> : null}
          {kind === "halftone" ? <HalftoneFilter id={id} /> : null}
          {kind === "glitch" ? <GlitchFilter id={id} /> : null}
          {kind === "paper" ? <PaperFilter id={id} /> : null}
          {kind === "chromatic" ? <ChromaticFilter id={id} /> : null}
        </svg>
      ) : null}
      {kind === "grain" ? <div className={styles.grainLayer} style={url()} /> : null}
      {kind === "vhs" ? (
        <>
          <div className={styles.vhsMain} style={url()} />
          <div className={styles.vhsTrack} style={url("-t")} />
        </>
      ) : null}
      {kind === "crt" ? <div className={styles.crtMain} style={url()} /> : null}
      {kind === "halftone" ? <div className={styles.halftoneMain} style={url()} /> : null}
      {kind === "paper" ? <div className={styles.paperMain} style={url()} /> : null}
      {kind === "chromatic" ? <div className={styles.chromaMain} style={url()} /> : null}
    </div>
  );
}
