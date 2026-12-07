interface ArtSource {
  backdrop_path?: string | null;
  images?: { logos?: { file_path: string; iso_639_1?: string | null }[] };
}

/**
 * TMDB backdrop + logo paths (English logo first, like the detail hero) used
 * as the fallback chain behind a pinned look image. Fail open: any error gives
 * no fallback, never a failed page.
 */
export async function tmdbFallbackArt(
  load: () => Promise<ArtSource | null | undefined>
): Promise<{ backdropPath?: string | null; logoPath?: string | null }> {
  try {
    const item = await load();
    if (!item) return {};
    const logos = item.images?.logos ?? [];
    const logo = logos.find((l) => l.iso_639_1 === "en") ?? logos[0];
    return { backdropPath: item.backdrop_path ?? null, logoPath: logo?.file_path ?? null };
  } catch (error: unknown) {
    void error;
    return {};
  }
}
