/** Gallery image URLs, fitting and the download. Pure, no React. */
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import type { Shot } from "./types";

export function shotUrl(shot: Shot, size: string): string {
  return `${TMDB_IMAGE_BASE}/${size}${shot.path}`;
}

/** The size a tile of about `cssWidth` px needs at 2x, never above the source. */
export function tileSize(shot: Shot, cssWidth: number): string {
  if (shot.kind === "poster") return cssWidth > 200 ? "w780" : "w500";
  if (shot.kind === "logo") return "w500";
  return cssWidth > 390 ? "w1280" : "w780";
}

/** The first, small image the viewer shows (usually already cached by a tile). */
export function previewSize(shot: Shot): string {
  if (shot.kind === "poster") return "w500";
  if (shot.kind === "logo") return "w500";
  return "w780";
}

/**
 * The box a shot takes inside `box` with object-contain, never larger than the
 * source (DESIGN.md: nothing is shown larger than its image).
 */
export function fitShot(shot: Shot, box: { w: number; h: number }, dpr = 1): { w: number; h: number } {
  const maxW = Math.min(box.w, shot.width / Math.max(1, dpr * 0.75));
  const maxH = Math.min(box.h, shot.height / Math.max(1, dpr * 0.75));
  const w = Math.min(maxW, maxH * shot.ratio);
  return { w: Math.round(w), h: Math.round(w / shot.ratio) };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

/** "dune-part-two-still-04-3840x2160.jpg" */
export function downloadName(title: string, shot: Shot, index: number): string {
  const ext = shot.path.split(".").pop() ?? "jpg";
  const n = String(index + 1).padStart(2, "0");
  return `${slugify(title) || "image"}-${shot.kind}-${n}-${shot.width}x${shot.height}.${ext}`;
}

/**
 * Saves the original file. TMDB answers with `Access-Control-Allow-Origin: *`,
 * so the bytes can be fetched and saved under a real name (a plain
 * `<a download>` is ignored cross-origin). Falls back to opening the file.
 */
export async function downloadShot(shot: Shot, fileName: string): Promise<void> {
  const url = shotUrl(shot, "original");
  // Same-origin mirror for networks that block image.tmdb.org (cdn.md → /tmdb-img).
  const mirror = `/tmdb-img/t/p/original${shot.path}`;
  const get = async (u: string) => {
    const res = await fetch(u, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
  };
  try {
    const blob = await get(url).catch(() => get(mirror));
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function shotLabel(shot: Shot): string {
  if (shot.kind === "logo") return "Logo";
  if (shot.kind === "poster") return shot.lang === null ? "Textless poster" : "Poster";
  return shot.lang === null ? "Textless still" : "Still";
}
