/**
 * Hand-made skins for a few big titles. A skin can fix the palette (when the
 * poster's colors are not the film's colors), pick the ambience, and add its
 * own hero art (`components/features/title-theme/title-skin.tsx`).
 *
 * Everything here is our own drawing in CSS: no studio logos, fonts or art
 * beyond what TMDB already serves for the title.
 */

import type { TitlePalette } from "./palette";

export const SKIN_IDS = [
  "black-hole",
  "christmas-lights",
  "dune",
  "eywa-wisps",
  "golden-snitch",
  "tumbleweed",
] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export interface TitleSkinDef {
  id: SkinId;
  /**
   * Where the art goes. "behind-title": inside the hero's text layer, under the
   * logo (the hero's backdrop is its own stacking context, so art meant to sit
   * between backdrop and text has to live there). "overlay": over the whole
   * hero, art and text included.
   */
  slot: "behind-title" | "overlay";
  palette?: TitlePalette;
  hideAmbience?: boolean;
}

const SKINS: Record<string, TitleSkinDef> = {
  // Interstellar: the accretion disk's gold, a slow black hole behind the hero.
  "movie:157336": {
    id: "black-hole",
    slot: "behind-title",
    palette: {
      accentDark: { l: 0.82, c: 0.15, h: 72 },
      accentLight: { l: 0.52, c: 0.13, h: 65 },
      secondary: { l: 0.78, c: 0.09, h: 230 },
      tint: { l: 0.22, c: 0.035, h: 65 },
      mono: false,
      source: "skin",
    },
  },
  // Stranger Things: string lights across the top that blink in turn, and red.
  "series:66732": {
    id: "christmas-lights",
    slot: "overlay",
    palette: {
      accentDark: { l: 0.64, c: 0.23, h: 25 },
      accentLight: { l: 0.5, c: 0.2, h: 25 },
      secondary: { l: 0.72, c: 0.12, h: 250 },
      tint: { l: 0.2, c: 0.05, h: 20 },
      mono: false,
      source: "skin",
    },
  },
  // Dune and Dune: Part Two: the logo as loose sand that the wind takes on
  // scroll, and a sandworm breaching in the empty sand beside it. No fixed
  // palette: the art's own colours are already the desert's.
  "movie:438631": { id: "dune", slot: "behind-title" },
  "movie:693134": { id: "dune", slot: "behind-title" },
  // Avatar and The Way of Water: woodsprites (seeds of the Tree of Souls)
  // drifting beside the title that come to the visitor's pointer. Over the
  // whole hero, so they can follow it across the art. Palette is authored.
  "movie:19995": { id: "eywa-wisps", slot: "overlay" },
  "movie:76600": { id: "eywa-wisps", slot: "overlay" },
  // The eight Harry Potter films: the Golden Snitch darts about the hero and
  // can be caught. Over the whole hero, so it can fly across the art and
  // behind the title. Palettes are authored; the specs set a darker `mood`
  // for the later films.
  "movie:671": { id: "golden-snitch", slot: "overlay" },
  "movie:672": { id: "golden-snitch", slot: "overlay" },
  "movie:673": { id: "golden-snitch", slot: "overlay" },
  "movie:674": { id: "golden-snitch", slot: "overlay" },
  "movie:675": { id: "golden-snitch", slot: "overlay" },
  "movie:767": { id: "golden-snitch", slot: "overlay" },
  "movie:12444": { id: "golden-snitch", slot: "overlay" },
  "movie:12445": { id: "golden-snitch", slot: "overlay" },
  // Breaking Bad: a tumbleweed blowing across the desert floor.
  "series:1396": { id: "tumbleweed", slot: "behind-title" },
};

export function getTitleSkin(mediaType: "movie" | "series", id: number): TitleSkinDef | null {
  return SKINS[`${mediaType}:${id}`] ?? null;
}
