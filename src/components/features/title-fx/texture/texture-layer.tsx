"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import type { Texture } from "@/lib/title-fx/catalog";
import styles from "../texture.module.css";

// The filters and their drivers load after the page, only where a title has a
// texture, so they never sit in a route's entry JS (performance.md item 15).
const FilmLive = dynamic(() => import("./film-live"), { ssr: false });

/** Textures that are plain CSS: nothing to load. */
const CSS_ONLY: ReadonlySet<Texture> = new Set<Texture>(["vignette", "sepia"]);

/**
 * The FILM (texture) layer. Every texture except vignette works through
 * `backdrop-filter`, i.e. it processes the hero behind it.
 *
 * It renders OUTSIDE the effects box: a portal into the box's parent, inset 0
 * in the same containing block, z-index 1 like the box, painted after it. Inside
 * the box it would be blind: a `mix-blend-mode` sibling (the light layer uses
 * them) turns the box into its own render surface, and a backdrop filter can
 * only see its render surface, i.e. the light and air layers, not the picture.
 *
 * Do not put opacity, filter, mask, mix-blend-mode or will-change on this
 * element or its wrappers, for the same reason. Nothing renders on the server;
 * the layer eases in after hydration.
 */
export function TextureLayer({ kind }: { kind: Texture }) {
  const [host, setHost] = useState<{ el: HTMLElement; outside: boolean } | null>(null);
  const anchor = useCallback((node: HTMLSpanElement | null) => {
    if (!node) return;
    const box = node.closest<HTMLElement>("[data-title-fx]");
    const parent = box?.parentElement;
    // No effects box around us (used on its own): stay in place.
    setHost(parent ? { el: parent, outside: true } : node.parentElement ? { el: node.parentElement, outside: false } : null);
  }, []);

  const layer = (
    <div
      className={`${styles.fx} ${styles[kind]} ${host?.outside ? styles.portal : ""}`}
      data-fx-texture={kind}
      aria-hidden="true"
    >
      {CSS_ONLY.has(kind) ? null : <FilmLive kind={kind} />}
    </div>
  );

  return (
    <>
      <span ref={anchor} hidden />
      {host ? createPortal(layer, host.el) : null}
    </>
  );
}
