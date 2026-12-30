import type { Atmosphere, FxCombo, Light, Texture } from "@/lib/title-fx/catalog";
import type { Lch } from "@/lib/title-theme/color";
import type { TitlePalette } from "@/lib/title-theme/palette";
import type { SkinId } from "@/lib/title-theme/skins";
import type { PresetId, PresetKnobs, PresetUse } from "./presets";

export type LookKey = `${"movie" | "series"}:${number}`;

export interface LayerSettings {
  /** 0-1.5, 1 = today's tuning. */
  intensity?: number;
  /** 0-2, particle count multiplier. */
  density?: number;
  /** 0.25-2. */
  speed?: number;
  /** 0.5-2, sprite/feature size. */
  scale?: number;
  color?: "accent" | "secondary" | "white" | "warm" | "cool";
  zone?: "stage" | "full" | "picture";
  /**
   * Degrees. Drifting air kinds: the direction the wind blows, clockwise from
   * "blowing right" (180 = blowing left). Rain: the slant, degrees off
   * vertical (positive = falling to the right, top-left to bottom-right;
   * negative = falling to the left; clamped to +-50). Unset = today's look.
   */
  wind?: number;
  /** Deterministic randomness: same scene every visit. */
  seed?: number;
  /**
   * Air only. The kind's built-in mist or haze sheets (rain's low mist
   * banks, sand's dust haze). false turns them off; unset = on (today).
   */
  mist?: boolean;
  /**
   * Air only. Limits the layer to part of the hero's height: shares of the
   * hero (layer) height from the top, 0..1, `from` < `to`, with soft
   * feathered inner edges. Unset = the whole height (today). E.g.
   * `{ from: 0, to: 0.6 }` keeps out of the lower 40%; `{ from: 0.7, to: 1 }`
   * is the bottom 30%.
   */
  band?: { from: number; to: number };
}

export interface LayerSpec<K> extends LayerSettings {
  kind: K;
}

export interface TitleLook {
  key: LookKey;
  /** Bump on every frozen change. */
  version: number;
  /** ISO date. */
  frozenAt: string;
  /** Cream may carry a skin with props. */
  tier: "cream" | "top";
  /** Why this look: the film's visual identity in a line or two. */
  notes: string;
  /** `null` = no pin (today's image). */
  images?: {
    backdrop?: { tmdbPath: string; focal?: { x: number; y: number } } | null;
    /**
     * `scale` (0.6-1.4) raises or lowers the size LIMITS (phones, tall logos); the art itself stays at most its
     * natural 500 px wide. `stretch` also sets the width to 500 px x scale: use it only when judged that way.
     */
    logo?: { tmdbPath: string; scale?: number; stretch?: boolean } | null;
  };
  /** Dark theme values; light derives. `null` = auto for that color. */
  palette?: {
    accent?: Lch | null;
    secondary?: Lch | null;
    base?: Lch | null;
  };
  layers?: {
    air?: LayerSpec<Atmosphere>[];
    /** null = force none, undefined = auto. */
    light?: LayerSpec<Light> | null;
    film?: LayerSpec<Texture> | null;
    /**
     * `slot` overrides where the skin sits (unset = the registry's slot for this
     * title, else behind the title). Presets set it for skins used off their title.
     */
    skin?: { id: SkinId; params?: Record<string, number | string>; slot?: "overlay" | "behind-title" } | null;
    /**
     * A named, tuned recipe (presets.ts) and its knobs. Raw slots above win; a
     * slot no preset and no raw layer fills is none. See `expandLook`.
     */
    preset?: PresetId;
    /** Knobs for `preset`. */
    quality?: PresetKnobs;
    /** Several presets, assembled in order (after `preset`). */
    presets?: PresetUse[];
  };
}

export interface FxSettings {
  air?: [LayerSettings | undefined, LayerSettings | undefined];
  light?: LayerSettings;
  film?: LayerSettings;
}

export interface ResolvedLook {
  palette: TitlePalette | null;
  combo: FxCombo;
  settings: FxSettings;
  skin: { id: SkinId; params: Record<string, number | string>; slot?: "overlay" | "behind-title" } | null;
  images: {
    backdropSrc: string | null;
    logoSrc: string | null;
    /** Pinned logo scale (0.6-1.4) of the size limits; null = today's size. */
    logoScale: number | null;
    /** Fixed logo width in px (`stretch`); null = the art's own width within the limits. */
    logoWidth: number | null;
    focal: { x: number; y: number } | null;
  };
  authored: boolean;
}
