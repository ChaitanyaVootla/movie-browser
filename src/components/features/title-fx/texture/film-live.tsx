"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import type { Texture } from "@/lib/title-fx/catalog";
import {
  GRAIN_TILE,
  glitchFrame,
  grainOverlayUrl,
  grainTileUrl,
  nextGlitchDelay,
  observeActive,
  seeded,
  supportsUrlFilter,
} from "@/lib/title-fx/texture/drivers";
import styles from "../texture.module.css";
import {
  ChromaticFilter,
  CrtFilter,
  GlitchFilters,
  GrainFilter,
  HalftoneFilter,
  PaperFilter,
  ROLE,
  VhsFilters,
} from "./film-filters";

const SEPIA = "sepia(0.4) saturate(0.8) contrast(0.94) brightness(1.04)";
/** Textures whose treatment is an SVG filter on the picture. */
const SVG_TREATED: ReadonlySet<Texture> = new Set<Texture>(["grain", "vhs", "crt", "halftone", "paper", "chromatic"]);
/** What other browsers get on the picture (CSS filter functions only). */
const PLAIN_TREATMENT: Partial<Record<Texture, string>> = {
  vhs: "saturate(0.8) contrast(0.95) brightness(1.03)",
  paper: "sepia(0.08) contrast(0.97) brightness(1.02)",
  sepia: SEPIA,
};
const GLITCH_SLICES = 4;

/** The hero pictures to treat: the title page's backdrops, else (the lab) the images beside the layer. */
function findPictures(layer: HTMLElement): HTMLImageElement[] {
  const article = layer.closest("[data-title-theme]");
  const hero = article ? Array.from(article.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")) : [];
  if (hero.length) return hero;
  const host = layer.closest("[data-title-fx]")?.parentElement;
  return host ? Array.from(host.querySelectorAll<HTMLImageElement>(":scope > img")) : [];
}

function visiblePicture(pictures: HTMLImageElement[]): HTMLImageElement | null {
  return pictures.find((img) => img.getBoundingClientRect().width > 0) ?? null;
}

/**
 * The FILM layer's working half, loaded after the page (next/dynamic,
 * ssr:false). The look is a static filter on the backdrop <img>, which the
 * browser rasterises once. Only small overlays move, on compositor-only
 * transforms at about 12 fps, and the glitch adds image-slice copies for a few
 * frames every several seconds. Nothing here uses backdrop-filter.
 */
export default function FilmLive({ kind }: { kind: Texture }) {
  const rawId = useId();
  const id = `film-${kind}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const svg = useMemo(() => supportsUrlFilter(), []);
  const dpr = useMemo(() => Math.min(3, Math.max(1, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1)), []);
  const grainTile = useMemo(() => (svg && kind === "grain" ? grainTileUrl() : ""), [svg, kind]);
  const flickerTile = useMemo(() => (kind === "grain" ? grainOverlayUrl() : ""), [kind]);
  const layer = useRef<HTMLDivElement>(null);
  const slices = useRef<HTMLDivElement>(null);

  // The treatment: a filter on the picture itself, off while the frame-time governor is engaged.
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const treatment = svg && SVG_TREATED.has(kind) ? `url(#${id})` : svg && kind === "sepia" ? SEPIA : (PLAIN_TREATMENT[kind] ?? "");
    const article = el.closest<HTMLElement>("[data-title-theme]");
    const treated = new Set<HTMLImageElement>();

    // Grain: one noise texel per DEVICE pixel.
    const tile = el.ownerDocument.querySelector(`#${id} [data-role="${ROLE.grain}"]`);
    tile?.setAttribute("width", (GRAIN_TILE / dpr).toFixed(2));
    tile?.setAttribute("height", (GRAIN_TILE / dpr).toFixed(2));

    // Chromatic: the displacement field spans the picture, radial in px.
    const sizeField = (img: HTMLImageElement | null) => {
      if (kind !== "chromatic" || !img) return;
      const w = Math.max(1, img.clientWidth);
      const h = Math.max(1, img.clientHeight);
      for (const ramp of el.ownerDocument.querySelectorAll(`#${id} [data-role="${ROLE.ramp}"]`)) {
        ramp.setAttribute("width", String(w));
        ramp.setAttribute("height", String(h));
      }
      const k = Math.min(1, h / w);
      const aspect = el.ownerDocument.querySelector(`#${id} [data-role="${ROLE.aspect}"]`);
      aspect?.setAttribute("slope", k.toFixed(4));
      aspect?.setAttribute("intercept", ((1 - k) / 2).toFixed(4));
    };
    const ro = kind === "chromatic" ? new ResizeObserver((entries) => sizeField(visiblePicture(entries.map((e) => e.target as HTMLImageElement)))) : null;

    const sync = () => {
      const governed = article?.hasAttribute("data-fx-quality") ?? false;
      const pictures = findPictures(el);
      for (const img of pictures) {
        if (!treated.has(img)) {
          treated.add(img);
          ro?.observe(img);
        }
        const want = governed ? "" : treatment;
        if (img.style.filter !== want) img.style.filter = want;
      }
      sizeField(visiblePicture(pictures));
    };
    sync();
    if (!treatment) return;

    // Backdrops arrive or swap after hydration (pending art, CDN fallback); the governor toggles its attribute.
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        sync();
      });
    });
    const root = article ?? el.closest("[data-title-fx]")?.parentElement;
    if (root) mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-fx-quality", "src"] });
    return () => {
      mo.disconnect();
      ro?.disconnect();
      cancelAnimationFrame(queued);
      for (const img of treated) img.style.filter = "";
    };
  }, [svg, kind, id, dpr]);

  // Glitch: rare, short bursts of torn image slices (copies of the picture), with an RGB split.
  useEffect(() => {
    const el = layer.current;
    const box = slices.current;
    if (kind !== "glitch" || !el || !box) return;
    const rows = Array.from(box.children) as HTMLElement[];
    const rand = seeded(Date.now() & 0xffff);
    let timer: number | undefined;
    let active = false;
    const clear = () => {
      box.hidden = true;
    };
    const frame = () => {
      const img = visiblePicture(findPictures(el));
      if (!img) return;
      const g = glitchFrame(rand, GLITCH_SLICES);
      const lr = el.getBoundingClientRect();
      const ir = img.getBoundingClientRect();
      const cs = getComputedStyle(img);
      const src = `url("${(img.currentSrc || img.src).replace(/"/g, "%22")}")`;
      rows.forEach((row, i) => {
        const s = g.slices[i];
        row.hidden = !s;
        if (!s) return;
        const top = Math.round(s.y * lr.height);
        row.style.top = `${top}px`;
        row.style.height = `${Math.max(2, Math.round(s.h * lr.height))}px`;
        const dx = (s.r / 255 - 0.5) * 110;
        const copies = Array.from(row.children) as HTMLElement[];
        copies.forEach((copy, c) => {
          const off = c === 0 ? dx : dx + g.split;
          copy.style.left = `${ir.left - lr.left + off}px`;
          copy.style.top = `${ir.top - lr.top - top}px`;
          copy.style.width = `${ir.width}px`;
          copy.style.height = `${ir.height}px`;
          copy.style.backgroundImage = src;
          copy.style.backgroundSize = cs.objectFit === "cover" ? "cover" : "100% 100%";
          copy.style.backgroundPosition = cs.objectPosition;
        });
        const [base, red] = copies;
        const split = svg && g.split > 0;
        if (base) base.style.filter = split ? `url(#${id}-gb)` : "none";
        if (red) {
          red.hidden = !split;
          red.style.filter = `url(#${id}-r)`;
        }
      });
      box.hidden = false;
    };
    const burst = (framesLeft: number) => {
      if (!active) return;
      if (framesLeft <= 0) {
        clear();
        timer = window.setTimeout(() => burst(2 + Math.floor(rand() * 4)), nextGlitchDelay(rand));
        return;
      }
      frame();
      timer = window.setTimeout(() => burst(framesLeft - 1), 50 + rand() * 60);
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
  }, [svg, kind, id]);

  const defs =
    svg && kind !== "vignette" && kind !== "sepia" ? (
      <svg className={styles.defs} width="0" height="0" aria-hidden="true" focusable="false">
        {kind === "grain" ? <GrainFilter id={id} grainTile={grainTile} /> : null}
        {kind === "vhs" ? <VhsFilters id={id} /> : null}
        {kind === "crt" ? <CrtFilter id={id} /> : null}
        {kind === "halftone" ? <HalftoneFilter id={id} /> : null}
        {kind === "glitch" ? <GlitchFilters id={id} /> : null}
        {kind === "paper" ? <PaperFilter id={id} /> : null}
        {kind === "chromatic" ? <ChromaticFilter id={id} /> : null}
      </svg>
    ) : null;

  return (
    <div ref={layer} className={styles.live} data-film-live={svg ? "filter" : "css"}>
      {/* Defs live in <body>: the governor hides this layer with display:none, which can disable filters inside it. */}
      {defs ? createPortal(defs, document.body) : null}
      {kind === "grain" ? (
        <div
          className={styles.grainFlicker}
          style={{ backgroundImage: `url(${flickerTile})`, backgroundSize: `${GRAIN_TILE / dpr}px ${GRAIN_TILE / dpr}px` }}
        />
      ) : null}
      {kind === "vhs" ? <div className={styles.vhsTrack} /> : null}
      {kind === "glitch" ? (
        <div ref={slices} className={styles.glitchSlices} hidden>
          {Array.from({ length: GLITCH_SLICES }, (_, i) => (
            <div key={i} className={styles.glitchRow} hidden>
              <div className={styles.glitchCopy} />
              <div className={`${styles.glitchCopy} ${styles.glitchRed}`} hidden />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
