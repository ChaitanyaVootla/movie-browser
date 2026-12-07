/**
 * Framework-free helpers for the FILM (texture) layer.
 *
 * Film is an image treatment: static SVG filters on the hero's backdrop <img>
 * (rasterised once), plus cheap overlays for anything that moves (a noise tile
 * on a compositor-only transform, image-slice copies during a glitch burst).
 * Nothing uses backdrop-filter: it re-filters the whole hero every time a layer
 * under it animates, which made scrolling heavy on the live site.
 */

/**
 * SVG reference filters on HTML elements are dependable in Chromium. Elsewhere
 * a filter that fails to resolve can hide the element, so other browsers get
 * CSS filter functions only.
 */
export function supportsUrlFilter(): boolean {
  if (typeof window === "undefined") return false;
  const nav: Navigator & { userAgentData?: unknown } = navigator;
  return typeof nav.userAgentData === "object" && nav.userAgentData !== null;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Calls `onChange(true)` while the element is on screen, the tab is visible and
 * motion is allowed; `onChange(false)` otherwise. Returns the cleanup.
 */
export function observeActive(el: Element, onChange: (active: boolean) => void): () => void {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let onScreen = false;
  let last: boolean | null = null;
  const update = () => {
    const active = onScreen && !document.hidden && !motion.matches;
    if (active !== last) {
      last = active;
      onChange(active);
    }
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) onScreen = e.isIntersecting;
    update();
  });
  io.observe(el);
  document.addEventListener("visibilitychange", update);
  motion.addEventListener("change", update);
  return () => {
    io.disconnect();
    document.removeEventListener("visibilitychange", update);
    motion.removeEventListener("change", update);
  };
}

/** A small seeded PRNG (mulberry32), so a tile is the same on every load. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GRAIN_TILE = 256;
let grainTile: string | null = null;

/**
 * A tileable mono film-grain tile as a PNG data URL: gaussian noise, barely
 * clumped (a little 3x3 blur mixed back in) so grains are not hard square pixels,
 * mean 0.5. Built once per page.
 */
export function grainTileUrl(): string {
  if (grainTile) return grainTile;
  const n = GRAIN_TILE;
  const rand = seeded(1729);
  const raw = new Float32Array(n * n);
  for (let i = 0; i < raw.length; i++) {
    // Box-Muller
    const u = Math.max(rand(), 1e-6);
    const v = rand();
    raw[i] = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const canvas = document.createElement("canvas");
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          sum += raw[((y + dy + n) % n) * n + ((x + dx + n) % n)];
        }
      }
      // Mostly the pixel itself, some of its neighbourhood: soft clumps.
      const g = raw[y * n + x] * 0.92 + (sum / 9) * 0.3;
      const v = Math.max(0, Math.min(255, Math.round(128 + g * 46)));
      const o = (y * n + x) * 4;
      img.data[o] = v;
      img.data[o + 1] = v;
      img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  grainTile = canvas.toDataURL("image/png");
  return grainTile;
}

let grainOverlay: string | null = null;

/**
 * The moving half of the grain: a tile of sparse light and dark specks with
 * alpha (a normal-blended overlay, no blend modes). Built once per page.
 */
export function grainOverlayUrl(): string {
  if (grainOverlay) return grainOverlay;
  const n = GRAIN_TILE;
  const rand = seeded(907);
  const canvas = document.createElement("canvas");
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const u = Math.max(rand(), 1e-6);
    const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
    const o = i * 4;
    const v = g > 0 ? 255 : 0;
    img.data[o] = v;
    img.data[o + 1] = v;
    img.data[o + 2] = v;
    // Only the tails show: most pixels stay clear, so it reads as grain, not haze.
    img.data[o + 3] = Math.max(0, Math.min(255, Math.round((Math.abs(g) - 0.6) * 150)));
  }
  ctx.putImageData(img, 0, 0);
  grainOverlay = canvas.toDataURL("image/png");
  return grainOverlay;
}

export interface GlitchSlice {
  /** Top, as a fraction of the box height (the driver converts to px). */
  y: number;
  /** Height, as a fraction of the box height. */
  h: number;
  /** Displacement-map red value, 0..255 (128 = none). */
  r: number;
}

export interface GlitchFrame {
  slices: GlitchSlice[];
  /** RGB split, in px. */
  split: number;
}

/** One frame of a glitch burst: a few thin bands torn sideways, a small RGB split. */
export function glitchFrame(rand: () => number, maxSlices: number): GlitchFrame {
  const count = 1 + Math.floor(rand() * Math.min(maxSlices, 4));
  const slices: GlitchSlice[] = [];
  for (let i = 0; i < count; i++) {
    const thin = rand() < 0.6;
    const h = thin ? 0.006 + rand() * 0.018 : 0.03 + rand() * 0.07;
    const y = rand() * (1 - h);
    const push = (thin ? 0.35 : 0.18) * (0.4 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1);
    slices.push({ y, h, r: Math.round(128 + push * 127) });
  }
  // Not every frame splits; when it does, by a pixel or two.
  return { slices, split: rand() < 0.35 ? 0 : 0.8 + rand() * 1.6 };
}

/** Wait before the next burst: rare, irregular. */
export function nextGlitchDelay(rand: () => number): number {
  return 5200 + rand() * 9000;
}
