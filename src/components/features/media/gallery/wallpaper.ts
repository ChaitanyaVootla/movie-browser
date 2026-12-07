/**
 * Gallery: resolution labels, the crop that fits an image to this
 * screen, and saving or sharing the result. Pure helpers plus two browser calls.
 */
import { shotUrl, slugify } from "./img";
import type { Shot } from "./types";

/** "4K", "QHD", "Full HD", "HD", or null for anything smaller. */
export function qualityLabel(w: number, h: number): string | null {
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  if (long >= 3840 && short >= 1600) return "4K";
  if (long >= 2560 && short >= 1080) return "QHD";
  if (long >= 1920 && short >= 800) return "Full HD";
  if (long >= 1280 && short >= 540) return "HD";
  return null;
}

export type Target = { w: number; h: number };

/** This device's screen in physical pixels (portrait on a phone held upright). */
export function screenTarget(): Target {
  const dpr = window.devicePixelRatio || 1;
  return { w: Math.round(window.screen.width * dpr), h: Math.round(window.screen.height * dpr) };
}

export type Crop = {
  /** Source rectangle, in the original image's pixels. */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Output size: the target, or smaller when the source can't fill it (never upscaled). */
  outW: number;
  outH: number;
  /** True when the output is the full target size. */
  sharp: boolean;
};

/**
 * The largest rectangle of the target's shape inside the image, slid to
 * `focus` (0 = left/top edge, 1 = right/bottom edge) along the free axis.
 */
export function cropFor(shot: Pick<Shot, "width" | "height">, target: Target, focus = 0.5): Crop {
  const want = target.w / target.h;
  const have = shot.width / shot.height;
  let sw: number;
  let sh: number;
  if (have > want) {
    sh = shot.height;
    sw = Math.round(sh * want);
  } else {
    sw = shot.width;
    sh = Math.round(sw / want);
  }
  const f = Math.min(1, Math.max(0, focus));
  const sx = Math.round((shot.width - sw) * f);
  const sy = Math.round((shot.height - sh) * f);
  const scale = Math.min(1, target.w / sw);
  return {
    sx,
    sy,
    sw,
    sh,
    outW: Math.round(sw * scale),
    outH: Math.round(sh * scale),
    sharp: sw >= target.w,
  };
}

/** Which way the crop window can slide: along x for a wide image, y for a tall one. */
export function cropAxis(shot: Pick<Shot, "width" | "height">, target: Target): "x" | "y" | null {
  const want = target.w / target.h;
  const have = shot.width / shot.height;
  if (Math.abs(have - want) < 0.01) return null;
  return have > want ? "x" : "y";
}

async function fetchOriginal(shot: Shot): Promise<Blob> {
  const get = async (u: string) => {
    const res = await fetch(u, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
  };
  // Same-origin mirror for networks that block image.tmdb.org.
  return get(shotUrl(shot, "original")).catch(() => get(`/tmdb-img/t/p/original${shot.path}`));
}

/** The original file's size in bytes, from a HEAD request (null if unknown). */
export async function originalBytes(shot: Shot): Promise<number | null> {
  try {
    const res = await fetch(shotUrl(shot, "original"), { method: "HEAD", mode: "cors" });
    const n = Number(res.headers.get("content-length"));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function formatBytes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1000))} KB`;
}

/** The file to save: the original bytes, or the crop drawn on a canvas as JPEG. */
export async function buildFile(shot: Shot, name: string, crop: Crop | null): Promise<File> {
  const original = await fetchOriginal(shot);
  if (!crop) return new File([original], name, { type: original.type || "image/jpeg" });
  const bitmap = await createImageBitmap(original);
  const canvas = document.createElement("canvas");
  canvas.width = crop.outW;
  canvas.height = crop.outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.outW, crop.outH);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  if (!blob) throw new Error("Encode failed");
  return new File([blob], name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
}

export function saveFile(file: File): void {
  const href = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = href;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

/** The system share sheet can take image files here (most phones, some desktops). */
export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] });
  } catch {
    return false;
  }
}

/** Resolves false when the person closed the sheet without sharing. */
export async function shareFile(file: File, title: string): Promise<boolean> {
  try {
    await navigator.share({ files: [file], title });
    return true;
  } catch {
    return false;
  }
}

export type Platform = "ios" | "android" | "other";

export function platform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

/** "dune-part-two-poster-03-1170x2532-wallpaper.jpg" */
export function wallpaperName(title: string, shot: Shot, index: number, crop: Crop): string {
  const n = String(index + 1).padStart(2, "0");
  return `${slugify(title) || "image"}-${shot.kind}-${n}-${crop.outW}x${crop.outH}-wallpaper.jpg`;
}
