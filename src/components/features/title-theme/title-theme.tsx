import { formatOklch, formatRgbTriplet, oklchToRgb, type Lch } from "@/lib/title-theme/color";
import { baseFrom, foregroundFor, type TitlePalette } from "@/lib/title-theme/palette";
import { pickCombo } from "@/lib/title-fx/pick";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { getTitleSkin } from "@/lib/title-theme/skins";
import { getTitleLook } from "@/lib/title-looks/registry";
import { paletteFromLook, resolveLook, skinTraits } from "@/lib/title-looks/resolve";
import { getTitlePalette } from "@/server/services/title-theme";
import type { AIDataResponse } from "@/server/services/ai-data-service";
import { TitleFx } from "@/components/features/title-fx/title-fx";
import { TitleFxStage } from "@/components/features/title-fx/title-fx-stage";
import { FxGovernor } from "@/components/features/title-fx/fx-governor";
import { TitleSkin } from "./title-skin";
import styles from "./title-ambience.module.css";

export interface TitleThemeSource {
  poster_path: string | null;
  genres?: { name: string }[];
  overview?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  images?: { logos?: { file_path: string; iso_639_1?: string | null }[] };
}

interface TitleThemeProps {
  mediaType: "movie" | "series";
  id: number;
  /** The page's own (React-cached) loads, passed unawaited. */
  title: Promise<TitleThemeSource | null>;
  ai: Promise<AIDataResponse | null>;
}

/** The value of the `data-title-theme` attribute the page puts on its <article>. */
export function titleThemeScope(mediaType: "movie" | "series", id: number): string {
  return `${mediaType}-${id}`;
}

/**
 * Per-title look: re-points the accent variables at colors from the title's
 * poster, and lays a mood-picked ambience over the hero.
 *
 * Renders inside the hero <section> under Suspense, so the hero paints first
 * and the colors arrive with the data. Title data only, nothing about the
 * viewer, so it is safe in the ISR-cached HTML.
 */
/** Palette, skin and effects for a title: shared by TitleTheme and TitleStage. */
async function resolveTitleLook(
  mediaType: "movie" | "series",
  id: number,
  item: TitleThemeSource,
  aiData: AIDataResponse | null
) {
  const skin = getTitleSkin(mediaType, id);
  const logos = item.images?.logos ?? [];
  const logoPath = (logos.find((l) => l.iso_639_1 === "en") ?? logos[0])?.file_path;
  const look = getTitleLook(mediaType, id);
  // An authored accent needs no art fetch at all.
  const authoredPalette = look?.palette?.accent ? paletteFromLook(look.palette) : null;
  const palette =
    authoredPalette ??
    skin?.palette ??
    (await getTitlePalette(mediaType, id, {
      posterPath: item.poster_path,
      backdropPath: item.backdrop_path,
      logoPath,
      // The hero shows a look's pinned images instead of the CDN copies; read those.
      pinnedBackdropPath: look?.images?.backdrop?.tmdbPath,
      pinnedLogoPath: look?.images?.logo?.tmdbPath,
    }));
  const date = item.release_date ?? item.first_air_date ?? null;
  const combo = pickCombo({
    mediaType,
    id,
    genres: item.genres?.map((g) => g.name) ?? [],
    year: date ? Number(date.slice(0, 4)) || null : null,
    mood: aiData?.mood ?? null,
    mono: palette?.mono ?? false,
    words: [
      ...(aiData?.insights.spoilerFree.vibes ?? []),
      ...(aiData?.insights.spoilerFree.themes ?? []),
      aiData?.hook ?? "",
      item.overview ?? "",
    ],
  });
  const resolved = resolveLook({ look, auto: { palette, combo, skin } });
  // Slot and hideAmbience follow the RESOLVED skin (an authored one may differ
  // from the auto registry entry, or be an authored "none").
  const traits = skinTraits(mediaType, id, resolved.skin);
  return {
    skin: resolved.skin,
    skinSlot: traits.slot,
    hideAmbience: traits.hideAmbience,
    palette: resolved.palette,
    combo: resolved.combo,
    settings: resolved.settings,
    backdropSrc:
      resolved.images.backdropSrc ??
      (item.backdrop_path ? `${TMDB_IMAGE_BASE}/w1280${item.backdrop_path}` : null),
  };
}

/**
 * The title's air effects BEHIND the logo and text (the stage layer). Put it in
 * the hero's content container, under Suspense, next to TitleSkinSlot.
 */
export async function TitleStage({ mediaType, id, title, ai }: TitleThemeProps) {
  const [item, aiData] = await Promise.all([title, ai]);
  if (!item) return null;
  const { hideAmbience, palette, combo, settings, backdropSrc } = await resolveTitleLook(mediaType, id, item, aiData);
  if (!palette || hideAmbience) return null;
  return (
    <TitleFxStage
      combo={combo}
      settings={settings}
      backdropSrc={backdropSrc}
    />
  );
}

export async function TitleTheme({ mediaType, id, title, ai }: TitleThemeProps) {
  const [item, aiData] = await Promise.all([title, ai]);
  if (!item) return null;
  const { skin, skinSlot, hideAmbience, palette, combo, settings, backdropSrc } = await resolveTitleLook(
    mediaType,
    id,
    item,
    aiData
  );

  const scope = titleThemeScope(mediaType, id);
  const css = palette ? paletteCss(scope, palette) : "";

  return (
    <>
      {css ? <style>{css}</style> : null}
      {palette && !hideAmbience ? (
        <TitleFx
          combo={combo}
          settings={settings}
          backdropSrc={backdropSrc}
          debug={process.env.NODE_ENV !== "production" ? `palette:${palette.source}` : undefined}
        />
      ) : null}
      {palette ? <div aria-hidden="true" className={styles.afterglow} /> : null}
      {palette && !hideAmbience ? <FxGovernor /> : null}
      {skin && skinSlot === "overlay" ? <TitleSkin skin={skin.id} params={skin.params} /> : null}
    </>
  );
}

function vars(accent: Lch): string {
  const fg = foregroundFor(accent);
  const brand = formatOklch(accent);
  return [
    `--brand:${brand}`,
    `--brand-foreground:${formatOklch(fg)}`,
    `--brand-rgb:${formatRgbTriplet(oklchToRgb(accent))}`,
    `--ring:${brand}`,
    `--sig:color-mix(in oklab, ${brand} 78%, #8a8a8a)`,
    `--chart-1:${brand}`,
  ].join(";");
}

/**
 * The hero's own base color: a very dark step of the accent's hue. The hero
 * already fades its backdrop into --hero-base (left edge, mobile bottom) and
 * --background (desktop bottom); pointing both at this color inside the hero
 * makes it fade into the title's color instead of into black, and the
 * afterglow below starts from exactly this color, so there is no seam.
 */
export function heroBaseFor(p: TitlePalette): Lch {
  return p.base ?? baseFrom(p.accentDark.h, p.mono ? 0 : 0.06);
}

function paletteCss(scope: string, p: TitlePalette): string {
  const sel = `[data-title-theme="${scope}"]`;
  const shared = [
    `--title-secondary-rgb:${formatRgbTriplet(oklchToRgb(p.secondary))}`,
    `--title-tint-rgb:${formatRgbTriplet(oklchToRgb(p.tint))}`,
  ].join(";");
  const base = heroBaseFor(p);
  const baseRgb = formatRgbTriplet(oklchToRgb(base));
  // Dark theme only: the light theme's page is light, so its hero must keep
  // fading into the light canvas.
  const hero = `.dark ${sel}>section:first-child{--hero-base:${formatOklch(base)};--hero-base-rgb:${baseRgb};--background:${formatOklch(base)}}`;
  // The two calls to action wear the accent (DESIGN.md -> Title theming):
  // Trailer filled, the Watch pill with an accent hairline and glyph.
  // A solid red pill with a play triangle reads as a video-site button or a
  // destructive action, so red accents get a tonal fill instead.
  const h = p.accentDark.h;
  const red = h >= 10 && h < 40;
  const label = formatOklch({ l: 0.8, c: Math.min(0.16, p.accentDark.c), h });
  const trailer = red
    ? `${sel} [data-title-cta="trailer"]{background:color-mix(in oklab,var(--brand) 26%,transparent);color:${label};border-color:rgb(var(--brand-rgb) / 0.55)}` +
      `${sel} [data-title-cta="trailer"]:hover{background:color-mix(in oklab,var(--brand) 36%,transparent)}`
    : `${sel} [data-title-cta="trailer"]{background:var(--brand);color:var(--brand-foreground);border-color:transparent;box-shadow:0 4px 18px -6px rgb(var(--brand-rgb) / 0.7)}` +
      `${sel} [data-title-cta="trailer"]:hover{background:var(--brand);filter:brightness(1.08)}`;
  const cta =
    trailer +
    `${sel} [data-title-cta="watch"]{border-color:rgb(var(--brand-rgb) / 0.45)}` +
    `${sel} [data-title-cta-icon]{color:var(--brand)}`;
  // Scrolling away from the hero: the front effects ease out. (A backdrop
  // parallax was tried and removed: the image moved under its own fade
  // overlay and opened a seam mid-hero.) The air reacts to scroll itself. Native scroll-driven animation, no JS; off under
  // reduced motion and where unsupported. Page-scroll timeline, not view():
  // the hero container clips with overflow:hidden (feature-pages.md).
  const scroll =
    `@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:scroll()){` +
        `${sel} [data-title-fx]{animation:tt-fx-out linear both;animation-timeline:scroll(root block);animation-range:0px 640px}` +
    `}}@keyframes tt-fx-out{to{opacity:.15}}`;
  // Quality levels set by FxGovernor when frames keep missing.
  const quality =
    `${sel}[data-fx-quality] [data-fx-texture]{display:none}` +
    `${sel}[data-fx-quality="2"] [data-fx-light],${sel}[data-fx-quality="3"] [data-fx-light]{display:none}` +
    `${sel}[data-fx-quality="3"] [data-title-stage]{display:none}`;
  return `${sel}{${vars(p.accentLight)};${shared}}.dark ${sel}{${vars(p.accentDark)}}${hero}${cta}${scroll}${quality}`;
}
