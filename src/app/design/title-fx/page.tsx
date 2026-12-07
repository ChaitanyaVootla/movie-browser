import type { Metadata } from "next";
import pLimit from "p-limit";
import { getMovie } from "@/server/actions/movie";
import { getSeries } from "@/server/actions/series";
import { getTitlePalette } from "@/server/services/title-theme";
import { getTitleSkin } from "@/lib/title-theme/skins";
import { baseFrom } from "@/lib/title-theme/palette";
import { formatRgbTriplet, oklchToRgb } from "@/lib/title-theme/color";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { CURATED } from "@/lib/title-fx/pick";
import { getMediaPath } from "@/lib/utils";
import { SPECS } from "@/lib/title-looks/specs";
import { resolveLook, paletteFromLook } from "@/lib/title-looks/resolve";
import { lookCost, COST_CAP } from "@/lib/title-looks/cost";
import { FxLab, type LabTitle } from "./lab";
import { ControlSet, type ControlItem } from "./lab-control-set";

/**
 * TITLE EFFECTS LAB: /design/title-fx
 *
 * Every effect on its own, and the hand-picked combinations on 24 real titles
 * with their real palettes. Switch any layer per title and copy the picks.
 * Not linked from the site; a review tool.
 */

export const metadata: Metadata = { title: "Title effects lab", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

async function load(key: string): Promise<LabTitle | null> {
  const [type, idText] = key.split(":");
  const id = Number(idText);
  const mediaType = type === "series" ? "series" : "movie";
  const item = mediaType === "movie" ? await getMovie(id) : await getSeries(id);
  if (!item) return null;
  const name = "title" in item ? item.title : item.name;
  const logos = item.images?.logos ?? [];
  const logoPath = (logos.find((l) => l.iso_639_1 === "en") ?? logos[0])?.file_path ?? null;
  const skin = getTitleSkin(mediaType, id);
  const palette =
    skin?.palette ??
    (await getTitlePalette(mediaType, id, {
      posterPath: item.poster_path,
      backdropPath: item.backdrop_path,
      logoPath,
    }));
  if (!palette) return null;
  const base = palette.base ?? baseFrom(palette.accentDark.h, 0.06);
  return {
    key,
    name,
    href: getMediaPath(mediaType, id, name),
    backdrop: item.backdrop_path ? `${TMDB_IMAGE_BASE}/w1280${item.backdrop_path}` : null,
    logo: logoPath ? `${TMDB_IMAGE_BASE}/w500${logoPath}` : null,
    vars: {
      "--brand-rgb": formatRgbTriplet(oklchToRgb(palette.accentDark)),
      "--title-secondary-rgb": formatRgbTriplet(oklchToRgb(palette.secondary)),
      "--hero-base-rgb": formatRgbTriplet(oklchToRgb(base)),
    },
    combo: CURATED[key] ?? {},
  };
}

async function loadControl(spec: (typeof SPECS)[number]): Promise<ControlItem | null> {
  const [type, idText] = spec.key.split(":");
  const id = Number(idText);
  const mediaType = type === "series" ? "series" : "movie";
  const item = mediaType === "movie" ? await getMovie(id) : await getSeries(id);
  if (!item) return null;
  const name = "title" in item ? item.title : item.name;
  const logos = item.images?.logos ?? [];
  const logoPath = (logos.find((l) => l.iso_639_1 === "en") ?? logos[0])?.file_path ?? null;
  const autoSkin = getTitleSkin(mediaType, id);
  const palette = spec.palette?.accent
    ? paletteFromLook(spec.palette)
    : (autoSkin?.palette ?? (await getTitlePalette(mediaType, id, { posterPath: item.poster_path, backdropPath: item.backdrop_path, logoPath })));
  const resolved = resolveLook({ look: spec, auto: { palette, combo: CURATED[spec.key] ?? {}, skin: autoSkin } });
  if (!resolved.palette) return null;
  const p = resolved.palette;
  const base = p.base ?? baseFrom(p.accentDark.h, 0.06);
  const backdrop =
    resolved.images.backdropSrc ?? (item.backdrop_path ? `${TMDB_IMAGE_BASE}/w1280${item.backdrop_path}` : null);
  const logo = resolved.images.logoSrc ?? (logoPath ? `${TMDB_IMAGE_BASE}/w500${logoPath}` : null);
  return {
    title: {
      key: spec.key,
      name,
      href: getMediaPath(mediaType, id, name),
      backdrop,
      logo,
      vars: {
        "--brand-rgb": formatRgbTriplet(oklchToRgb(p.accentDark)),
        "--title-secondary-rgb": formatRgbTriplet(oklchToRgb(p.secondary)),
        "--hero-base-rgb": formatRgbTriplet(oklchToRgb(base)),
      },
      combo: resolved.combo,
    },
    tier: spec.tier,
    version: spec.version,
    frozenAt: spec.frozenAt,
    notes: spec.notes,
    cost: lookCost(resolved),
    costCap: COST_CAP,
    settings: resolved.settings,
    skin: resolved.skin,
    logoScale: resolved.images.logoScale,
  };
}

export default async function TitleFxLabPage() {
  const titles = (await Promise.all(Object.keys(CURATED).map((k) => load(k).catch(() => null)))).filter(
    (t): t is LabTitle => t !== null
  );
  // Bounded: 100+ specs must not fire 100+ concurrent title loads at the shared server.
  const limit = pLimit(6);
  const items = (await Promise.all(SPECS.map((sp) => limit(() => loadControl(sp).catch(() => null))))).filter(
    (x): x is ControlItem => x !== null
  );
  return <FxLab titles={titles} controlSet={<ControlSet items={items} />} />;
}
