import type { FxCombo } from "@/lib/title-fx/catalog";
import type { Lch } from "@/lib/title-theme/color";
import type { TitlePalette } from "@/lib/title-theme/palette";
import { getTitleSkin, type TitleSkinDef } from "@/lib/title-theme/skins";
import { expandLook } from "./presets";
import type { FxSettings, LayerSettings, ResolvedLook, TitleLook } from "./types";

const TMDB = "https://image.tmdb.org/t/p";

function settingsOf<K extends { kind: string }>(spec: K): LayerSettings {
  const { kind: _kind, ...rest } = spec;
  void _kind;
  return rest as LayerSettings;
}

/** Dark accent as authored; light accent is the same hue at L 0.5, chroma capped at 0.2. */
export function paletteFromLook(p: NonNullable<TitleLook["palette"]>): TitlePalette {
  const accent: Lch = p.accent ?? p.secondary ?? p.base ?? { l: 0.8, c: 0.1, h: 0 };
  const secondary: Lch = p.secondary ?? accent;
  const tint: Lch = p.base ?? { l: 0.22, c: Math.min(accent.c, 0.04), h: accent.h };
  return {
    accentDark: accent,
    accentLight: { l: 0.5, c: Math.min(accent.c, 0.2), h: accent.h },
    secondary,
    tint,
    ...(p.base ? { base: p.base } : {}),
    mono: false,
    source: "authored",
  };
}

/** The pinned hero images of a look (all null when nothing is pinned). */
export function lookImages(look: TitleLook | null): ResolvedLook["images"] {
  const bd = look?.images?.backdrop;
  const lg = look?.images?.logo;
  return {
    backdropSrc: bd ? `${TMDB}/w1280${bd.tmdbPath}` : null,
    logoSrc: lg ? `${TMDB}/w500${lg.tmdbPath}` : null,
    logoScale: lg?.scale ?? null,
    logoWidth: lg?.stretch && lg.scale ? Math.round(500 * lg.scale) : null,
    focal: bd?.focal ?? null,
  };
}

/**
 * Slot and ambience rule of the RESOLVED skin (authored `skin: null` = none,
 * an authored id that differs from the registry's takes the default slot).
 */
export function skinTraits(
  mediaType: "movie" | "series",
  id: number,
  resolved: ResolvedLook["skin"]
): { slot: "behind-title" | "overlay" | null; hideAmbience: boolean } {
  if (!resolved) return { slot: null, hideAmbience: false };
  const auto = getTitleSkin(mediaType, id);
  const same = auto !== null && auto.id === resolved.id;
  const hideAmbience = same ? (auto.hideAmbience ?? false) : false;
  // An authored slot (presets set one) wins; else the registry's for this title, else behind the title.
  if (resolved.slot) return { slot: resolved.slot, hideAmbience };
  if (same) return { slot: auto.slot, hideAmbience };
  return { slot: "behind-title", hideAmbience: false };
}

/**
 * Film grain is off everywhere (owner, Dec 10 2026: "looks weird on all titles"). It is
 * dropped here, the one point every hero's look passes through, so both the automatic
 * pick (grain was the default texture for live action) and authored specs that still
 * name it resolve to no texture. Other textures are untouched.
 */
function withoutGrain(combo: FxCombo, settings: FxSettings): { combo: FxCombo; settings: FxSettings } {
  if (combo.texture !== "grain") return { combo, settings };
  const rest = { ...settings };
  delete rest.film;
  return { combo: { ...combo, texture: null }, settings: rest };
}

export function resolveLook(args: {
  look: TitleLook | null;
  auto: { palette: TitlePalette | null; combo: FxCombo; skin: TitleSkinDef | null };
}): ResolvedLook {
  const { auto } = args;
  // Presets expand to raw layers here (a no-op for a look without presets).
  const look = args.look ? expandLook(args.look) : null;
  const autoSkin = auto.skin ? { id: auto.skin.id, params: {} } : null;
  if (!look) {
    return {
      palette: auto.palette,
      ...withoutGrain(auto.combo, {}),
      skin: autoSkin,
      images: lookImages(null),
      authored: false,
    };
  }

  const layers = look.layers ?? {};
  const combo: FxCombo = { ...auto.combo };
  const settings: FxSettings = {};

  if (layers.air !== undefined) {
    const [a, b] = layers.air;
    combo.atmosphere = a?.kind ?? null;
    combo.atmosphere2 = b?.kind ?? null;
    settings.air = [a ? settingsOf(a) : undefined, b ? settingsOf(b) : undefined];
  }
  if (layers.light !== undefined) {
    combo.light = layers.light?.kind ?? null;
    if (layers.light) settings.light = settingsOf(layers.light);
  }
  if (layers.film !== undefined) {
    combo.texture = layers.film?.kind ?? null;
    if (layers.film) settings.film = settingsOf(layers.film);
  }

  const skin =
    layers.skin === undefined
      ? autoSkin
      : layers.skin
        ? {
            id: layers.skin.id,
            params: layers.skin.params ?? {},
            ...(layers.skin.slot ? { slot: layers.skin.slot } : {}),
          }
        : null;

  const palette = look.palette?.accent ? paletteFromLook(look.palette) : auto.palette;

  return {
    palette,
    ...withoutGrain(combo, settings),
    skin,
    images: lookImages(look),
    authored: true,
  };
}
