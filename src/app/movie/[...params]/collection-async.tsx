import { getMovieCollection } from "@/server/services/tmdb";
import { getCollectionFromPostgres } from "@/server/db/postgres";
import { CollectionSection } from "@/components/features/media/collection-section";
import { extractLightCollection } from "@/types/client-props";
import type { Collection } from "@/types";

/**
 * The collection / franchise row of the movie page: PostgreSQL first, TMDB as
 * the fallback. Rendered inside a Suspense boundary by `page.tsx` (moved out of
 * it to keep that file under the 800-line limit; behaviour unchanged).
 */
export async function CollectionAsync({
  collectionId,
  currentMovieId,
}: {
  collectionId: number;
  currentMovieId: number;
}) {
  try {
    // Try PostgreSQL first
    const USE_POSTGRES = process.env.USE_POSTGRES_DATA === "true";
    let collection: Collection | null = null;

    if (USE_POSTGRES) {
      collection = await getCollectionFromPostgres(collectionId);
    }

    // Fallback to TMDB if not in PostgreSQL
    if (!collection) {
      const collectionData = await getMovieCollection(collectionId);
      if (!collectionData) return null;

      collection = {
        id: collectionData.id as number,
        name: collectionData.name as string,
        overview: collectionData.overview as string | undefined,
        poster_path: collectionData.poster_path as string | null,
        backdrop_path: collectionData.backdrop_path as string | null,
        parts: collectionData.parts as Collection["parts"],
      };
    }

    // Extract light collection to strip overview from parts (~2-15KB savings)
    // Note: JSX in try/catch is valid in RSC - it catches data fetch errors, not render errors
    /* eslint-disable react-hooks/error-boundaries */
    return (
      <CollectionSection
        collection={extractLightCollection(collection)}
        currentMovieId={currentMovieId}
        className="mt-8 md:mt-12"
      />
    );
    /* eslint-enable react-hooks/error-boundaries */
  } catch {
    return null;
  }
}
