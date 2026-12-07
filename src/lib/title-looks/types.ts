import type { Atmosphere, FxCombo, Light, Texture } from "@/lib/title-fx/catalog";
import type { Lch } from "@/lib/title-theme/color";
import type { TitlePalette } from "@/lib/title-theme/palette";
import type { SkinId } from "@/lib/title-theme/skins";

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
  /** Degrees, for air kinds that drift. */
  wind?: number;
  /** Deterministic randomness: same scene every visit. */
  seed?: number;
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
    logo?: { tmdbPath: string; scale?: number } | null;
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
    skin?: { id: SkinId; params?: Record<string, number | string> } | null;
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
  skin: { id: SkinId; params: Record<string, number | string> } | null;
  images: {
    backdropSrc: string | null;
    logoSrc: string | null;
    /** Pinned logo scale (0.6-1.4); null = today's size. */
    logoScale: number | null;
    focal: { x: number; y: number } | null;
  };
  authored: boolean;
}
