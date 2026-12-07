import type { Metadata } from "next";
import { getMovie } from "@/server/actions/movie";
import { getSeries } from "@/server/actions/series";
import { getTitlePalette } from "@/server/services/title-theme";
import { getTitleSkin } from "@/lib/title-theme/skins";
import { baseFrom } from "@/lib/title-theme/palette";
import { formatRgbTriplet, oklchToRgb } from "@/lib/title-theme/color";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { CURATED } from "@/lib/title-fx/pick";
import { getMediaPath } from "@/lib/utils";
import { FxLab, type LabTitle } from "./lab";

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

export default async function TitleFxLabPage() {
  const titles = (await Promise.all(Object.keys(CURATED).map((k) => load(k).catch(() => null)))).filter(
    (t): t is LabTitle => t !== null
  );
  return <FxLab titles={titles} />;
}
