"use client";

import dynamic from "next/dynamic";
import type { Texture } from "@/lib/title-fx/catalog";
import { filmTuning, isFilmOff, overlayVars } from "@/lib/title-fx/texture/settings";
import type { LayerSettings } from "@/lib/title-looks/types";
import styles from "../texture.module.css";

// The treatments and their drivers load after the page, only where a title has
// a texture, so they never sit in a route's entry JS (performance.md item 15).
const FilmLive = dynamic(() => import("./film-live"), { ssr: false });

/** Textures that are plain CSS: nothing to load. */
const CSS_ONLY: ReadonlySet<Texture> = new Set<Texture>(["vignette"]);

/**
 * The FILM (texture) layer. The look is an image treatment: film-live.tsx sets
 * a static filter on the hero's backdrop <img> (rasterised once). What renders
 * here are only light overlays: vignette and edge gradients, and the few
 * moving bits (grain flicker, VHS tracking band, CRT refresh bar, glitch
 * slices), all on compositor-only transforms at about 12 fps.
 *
 * Never use backdrop-filter in this layer: it re-filters the whole hero every
 * time anything under it animates (measured: the single biggest cost on the
 * title page). `data-fx-texture` is what the frame-time governor hides.
 *
 * `settings` (a look's film layer): intensity scales the treatment and the
 * overlays, speed the flicker/band/burst rates (lib/title-fx/texture/settings.ts).
 * Undefined = today exactly; intensity 0 = no treatment and no overlays.
 */
export function TextureLayer({ kind, settings }: { kind: Texture; settings?: LayerSettings }) {
  const tuning = filmTuning(settings);
  if (isFilmOff(tuning)) return <div className={styles.fx} data-fx-texture={kind} aria-hidden="true" />;
  return (
    <div className={`${styles.fx} ${styles[kind] ?? ""}`} style={overlayVars(tuning)} data-fx-texture={kind} aria-hidden="true">
      {CSS_ONLY.has(kind) ? null : <FilmLive kind={kind} tuning={tuning} />}
    </div>
  );
}
