import { CancelledLabel } from "@/components/features/media/cancelled";
import { isCancelledStatus } from "@/lib/series-status";
import { Suspense, cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getSeries as getSeriesBase } from "@/server/actions/series";
import { getSeasonEpisodesFromPostgres } from "@/server/db/postgres/season-episodes";
import { getDefaultSeasonNumber } from "@/lib/series-default-season";
import { watchDescription, watchIntro } from "@/lib/seo/meta-description";
import { watchTitle } from "@/lib/seo/meta-title";
import { seriesExists } from "@/server/services/media-exists";
import { getMediaPath } from "@/lib/utils";
import { getReleaseInfo, todayString } from "@/lib/release-state";

// Deduplicate getSeries calls within the same request
// generateMetadata, HeroContentAsync, SeriesContentAsync all use the same cached result
const getSeries = cache(getSeriesBase);

// ISR: cache the rendered page for 1h (see movie page for rationale) — cuts SSR
// CPU under crawler/repeat traffic; live ratings still stream via SSE per load.
export const revalidate = 3600;

/** Id of the similar-titles block; the empty Watch pill links to it. */
const SIMILAR_ANCHOR_ID = "similar";

// REQUIRED for ISR: without generateStaticParams, a dynamic route is rendered
// per-request and `revalidate` above is a no-op (verified: no route-cache
// entries ever written). Empty array = prerender nothing at build time, but
// cache every on-demand render for the revalidate window (dynamicParams
// defaults to true).
export async function generateStaticParams(): Promise<{ params: string[] }[]> {
  return [];
}
import { getAIData, aiDataResponseToSummary } from "@/server/services/ai-data-service";

// Same dedup for AI data — generateMetadata uses the hook/themes (unique SEO
// content) and both async sections render from it; one PG read per request.
const getAIDataCached = cache(getAIData);
// Direct file imports, not the media barrel (performance.md item 15).
import { MediaGallery } from "@/components/features/media/gallery/media-gallery";
import { gallerySetFromDetail } from "@/components/features/media/gallery/gallery-set";
import {
  MediaActionBar,
  MediaOverview,
  VideoGallery,
  SimilarSection,
  SimilarSectionSkeleton,
  RecentTracker,
  HeroBackdropShell,
  HeroLogoShell,
  HeroMediaProvider,
  HeroMediaUpdater,
  WatchOptions,
  DetailBadges,
  AIQuestionsSection,
  DeepDiveSection,
  MediaContextUpdater,
  EnrichmentProvider,
  EnrichmentRefreshIndicator,
  LiveRatings,
  LiveAIHook,
  LiveAISections,
} from "@/components/features/media";
import { sortVideos } from "@/lib/video-utils";
import { getMediaBadges } from "@/lib/badges";
import { SeasonSelector, EpisodeInfoSection } from "@/components/features/series";
import {
  SeriesTrackingProvider,
  SeriesProgressInline,
} from "@/components/features/tracking";
import NextLink from "next/link";
// Direct file imports, NOT the reviews/discussion barrels: in an RSC page every
// "use client" component a barrel re-exports becomes a client reference of this
// route, so the barrels shipped unused editors/dialogs to every detail page.
import { ReviewsSection } from "@/components/features/reviews/reviews-section";
import { FeatureLinks } from "@/components/features/features/feature-links";
import { TitleStage, TitleTheme, titleThemeScope } from "@/components/features/title-theme/title-theme";
import { getTitleLook } from "@/lib/title-looks/registry";
import { lookImages } from "@/lib/title-looks/resolve";
import { TitleSkinSlot } from "@/components/features/title-theme/title-skin";
import { UnreleasedPill } from "@/components/features/media/release-pills";
import { SeriesSchema } from "./series-schema";
import { ReviewsRatingsEntry } from "@/components/features/reviews/reviews-ratings-entry";
import { DiscussionSection } from "@/components/features/discussion/discussion-section";
import { DiscussionEntryStrip } from "@/components/features/discussion/discussion-entry-strip";
import { discussionsHref } from "@/components/features/discussion/discussion-entry-strip-href";
import {
  EpisodeDiscussPage,
  generateDiscussMetadata,
  parseDiscussParams,
} from "./discuss-page";
import {
  parseSeriesDiscussions,
  generateSeriesDiscussionsMetadata,
  SeriesDiscussionsView,
} from "./discussions-page";
import { Skeleton } from "@/components/ui/skeleton";
import { SITE_NAME, SITE_URL, TMDB_IMAGE_BASE, CDN_IMAGE_BASE } from "@/lib/constants";
import {
  extractSeriesOverviewProps,
  extractWatchOptionsItem,
  extractTrailerData,
  extractLightVideos,
  extractSeasonSelectorSeasons,
  extractLightEpisode,
  extractOverviewAISummary,
  extractOverviewAIInsights,
} from "@/types/client-props";

interface SeriesPageProps {
  params: Promise<{
    params: string[]; // [seriesId] or [seriesId, slug]
  }>;
  searchParams: Promise<{
    __e2e_error?: string; // Test-only: triggers error boundary for E2E testing
  }>;
}

// Generate SEO metadata
export async function generateMetadata({ params }: SeriesPageProps): Promise<Metadata> {
  const { params: routeParams } = await params;

  // Per-episode discussion pages (Task 13) ride this catch-all (Next.js
  // forbids a sibling [seriesId] segment). Branch before the detail-page logic.
  const discuss = parseDiscussParams(routeParams);
  if (discuss) return generateDiscussMetadata(discuss);

  // Dedicated series discussions index page (trailing `discussions` segment).
  const discussionsSeriesId = parseSeriesDiscussions(routeParams);
  if (discussionsSeriesId !== null) return generateSeriesDiscussionsMetadata(discussionsSeriesId);

  const seriesId = routeParams[0];
  const id = parseInt(seriesId, 10);

  // STATUS CODES NOW LIVE IN THE PROXY, NOT HERE — see the movie page's
  // generateMetadata for the full rationale. This route has loading.tsx, so
  // the throws below are a nearly-dead fallback for proxy-bypassing requests
  // (dev direct hits, tests, resolver fail-open); real 404/308s are emitted
  // pre-render by src/proxy.ts via src/server/proxy/media-resolver.ts.
  if (isNaN(id)) {
    notFound();
  }

  // AI data rides along (~5ms PG read, deduped with the page render below).
  const [series, aiData] = await Promise.all([getSeries(id), getAIDataCached(id, "series")]);

  if (!series) {
    // Fallback only (proxy already 404'd definitively-missing ids): treat a
    // transient fetch failure as a graceful 200 shell render.
    if (!(await seriesExists(id))) {
      notFound();
    }
    return { title: "Series Not Found" };
  }

  // Canonicalization fallback — the proxy 308s wrong/missing slugs before the
  // page runs; this only fires for proxy-bypassing requests (soft redirect).
  const canonicalPath = getMediaPath("series", series.id, series.name);
  if (`/series/${routeParams.join("/")}` !== canonicalPath) {
    permanentRedirect(canonicalPath);
  }

  const year = series.first_air_date?.split("-")[0];
  const titleBase = year ? `${series.name} (${year})` : series.name;
  // "where to watch X" is the #1 query class for this site — bake the intent
  // into the SERP title, within Google's ~60-character display budget.
  const title = watchTitle(titleBase, SITE_NAME);
  // A series that has not aired leads with its premiere date, not with
  // streaming options it does not have (wording in watchIntro).
  const release = getReleaseInfo(
    { mediaType: "series", date: series.first_air_date, status: series.status },
    todayString()
  );
  const intro = watchIntro(titleBase, "series", release.phase, series.first_air_date);
  // Prefer the AI hook over the TMDB overview: every TMDB-based site serves
  // the identical overview text (duplicate SERP snippets); the hook is unique
  // to us. Fall back to the overview for un-enriched long-tail titles.
  const aiHook =
    typeof aiData?.hook === "string" && aiData.hook.trim().length > 0
      ? aiData.hook.trim()
      : null;
  // watchDescription strips the markdown emphasis some hooks carry (*their*).
  const description = watchDescription(intro, aiHook ?? series.overview);
  const backdropUrl = series.backdrop_path
    ? `${TMDB_IMAGE_BASE}/w1280${series.backdrop_path}`
    : undefined;
  const posterUrl = series.poster_path ? `${TMDB_IMAGE_BASE}/w500${series.poster_path}` : undefined;

  return {
    // absolute: opt out of the layout's "%s - Movie Browser" template — the
    // brand is already in the watch-intent title.
    title: { absolute: title },
    description,
    keywords: [
      series.name,
      ...(series.genres?.map((g) => g.name) || []),
      "tv show",
      "series",
      "watch",
      "streaming",
      year,
    ].filter(Boolean) as string[],
    // Adult titles stay reachable for direct visitors but leave search indexes —
    // see the movie page's generateMetadata for the full rationale. Derived from
    // the already-fetched series row (TMDB's TV `adult` flag, persisted by
    // hydration), so no dynamic APIs and ISR is unaffected.
    ...(series.adult ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: "video.tv_show",
      siteName: SITE_NAME,
      locale: "en_US",
      title: series.name,
      description,
      url: `${SITE_URL}${canonicalPath}`,
      images: backdropUrl
        ? [
            {
              url: backdropUrl,
              width: 1280,
              height: 720,
              alt: `${series.name} backdrop`,
            },
          ]
        : posterUrl
          ? [
              {
                url: posterUrl,
                width: 500,
                height: 750,
                alt: `${series.name} poster`,
              },
            ]
          : [],
    },
    twitter: {
      card: "summary_large_image",
      title: titleBase,
      description,
      images: backdropUrl ? [backdropUrl] : posterUrl ? [posterUrl] : [],
    },
    alternates: {
      canonical: `${SITE_URL}${canonicalPath}`,
      // LLM-friendly markdown twin: <link rel="alternate" type="text/markdown">
      types: { "text/markdown": `${SITE_URL}${canonicalPath}.md` },
    },
  };
}

// Preload CDN images for faster LCP
function ImagePreloader({ seriesId, pinned }: { seriesId: number; pinned: ReturnType<typeof lookImages> }) {
  // A pinned title look preloads its pinned art; the CDN-by-id URLs otherwise.
  const backdropUrl = pinned.backdropSrc ?? `${CDN_IMAGE_BASE}/series/${seriesId}/backdrop.webp`;
  const logoUrl = pinned.logoSrc ?? `${CDN_IMAGE_BASE}/series/${seriesId}/logo.webp`;

  return (
    <>
      <link rel="preload" as="image" href={backdropUrl} fetchPriority="high" />
      <link rel="preload" as="image" href={logoUrl} fetchPriority="high" />
    </>
  );
}

// Hero content skeleton - shown while data loads
function HeroContentSkeleton() {
  return (
    <div className="hero-content-width pb-5 md:pb-6 lg:pb-8 flex flex-col items-start gap-2.5 md:gap-3">
      {/* Badges skeleton */}
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24 rounded-full bg-white/10" />
        <Skeleton className="h-6 w-28 rounded-full bg-white/10" />
      </div>

      {/* Ratings skeleton */}
      <Skeleton className="h-8 w-52 rounded-full bg-white/10" />

      {/* Watch options skeleton */}
      <div className="flex gap-2">
        <Skeleton className="h-9 w-28 rounded-lg bg-white/10" />
        <Skeleton className="h-9 w-28 rounded-lg bg-white/10" />
      </div>
    </div>
  );
}

// Page content skeleton - overview, cast, etc.
function PageContentSkeleton() {
  return (
    <>
      {/* Action bar skeleton */}
      <div className="mt-2 md:mt-3 px-4 md:px-8 lg:px-12">
        <div className="flex gap-3">
          <Skeleton className="h-10 w-32 rounded-lg" />
          <Skeleton className="h-10 w-10 rounded-lg" />
          <Skeleton className="h-10 w-10 rounded-lg" />
          <Skeleton className="h-10 w-10 rounded-lg" />
        </div>
      </div>

      {/* Season selector skeleton */}
      <section className="mt-4 md:mt-6 px-4 md:px-8 lg:px-12">
        <div className="space-y-4">
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-lg flex-shrink-0" />
            ))}
          </div>
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex-shrink-0 w-[200px] sm:w-[240px]">
                <Skeleton className="aspect-video rounded-lg mb-2" />
                <Skeleton className="h-4 w-full mb-1" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Next episode skeleton */}
      <section className="mt-6 md:mt-8 px-4 md:px-8 lg:px-12">
        <Skeleton className="h-32 w-full max-w-xl rounded-xl" />
      </section>

      {/* Overview section skeleton */}
      <section className="py-4 md:py-5 px-4 md:px-8 lg:px-12">
        <div className="rounded-xl bg-card/40 border border-white/5 backdrop-blur-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1px_280px] xl:grid-cols-[1fr_1px_320px]">
            <div className="p-5 md:p-6 space-y-4">
              <Skeleton className="h-4 w-20 mb-3" />
              <Skeleton className="h-4 w-full mb-2" />
              <Skeleton className="h-4 w-full mb-2" />
              <Skeleton className="h-4 w-3/4" />
            </div>
            <div className="hidden lg:block bg-white/10" />
            <div className="p-5 md:p-6 space-y-3 border-t lg:border-t-0 border-white/10">
              <Skeleton className="h-4 w-16 mb-4" />
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Cast skeleton */}
      <section className="space-y-4">
        <div className="px-4 md:px-8 lg:px-12 flex items-center gap-2">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-6 w-24" />
        </div>
        <div className="flex gap-4 px-4 md:px-8 lg:px-12 overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex-shrink-0 w-[90px] sm:w-[100px] md:w-[110px]">
              <Skeleton className="aspect-[2/3] rounded-lg mb-1.5" />
              <Skeleton className="h-3 w-full mb-1" />
              <Skeleton className="h-2.5 w-3/4" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

// Async hero content - fetches data and renders badges, genres, ratings, watch options, hook
async function HeroContentAsync({ seriesId }: { seriesId: number }) {
  // Fetch series and AI data in parallel
  const [series, aiData] = await Promise.all([
    getSeries(seriesId),
    getAIDataCached(seriesId, "series"),
  ]);
  if (!series) return null;

  // Convert to legacy format for components that still use it
  const aiSummary = aiData ? aiDataResponseToSummary(aiData) : null;

  const displayRatings = series.ratings?.length
    ? series.ratings
    : series.vote_average && series.vote_average > 0
      ? [{ name: "TMDB", rating: Math.round(series.vote_average * 10).toString() }]
      : [];

  // Get badges for detail page (show more than cards). "detail" leaves out
  // "Coming Soon": the dated pill below says it better.
  const badges = getMediaBadges(series, { maxBadges: 3, context: "detail" });

  // Get English logo for fallback (prefer English, then first available)
  const englishLogo = series.images?.logos?.find((logo) => logo.iso_639_1 === "en");
  const logoPath = englishLogo?.file_path ?? series.images?.logos?.[0]?.file_path;

  return (
    <div className="flex flex-col items-center md:items-start gap-2 md:gap-3 pb-2 md:pb-6 lg:pb-8 md:hero-content-width">
      {/* Provide TMDB fallback data to hero shells via context */}
      <HeroMediaUpdater
        tmdbBackdropPath={series.backdrop_path}
        tmdbLogoPath={logoPath}
        title={series.name}
      />
      {/* No backdrop art anywhere: the hero starts in its compact layout
          (globals.css, [data-hero-no-art]) instead of jumping once the image fails. */}
      {!series.backdrop_path && !lookImages(getTitleLook("series", series.id)).backdropSrc && (
        <span data-hero-no-art="" hidden />
      )}

      {/* AI Hook - tagline above content (live-updated via SSE) */}
      <LiveAIHook initialHook={aiSummary?.hook ?? null} />

      {/* Status badges (trending, new season, currently airing, etc.) */}
      {badges.length > 0 && <DetailBadges badges={badges} className="drop-shadow-md" />}

      {/* Cancelled: the loudest tell on the page, so nobody weighs a show that
          stopped without its planned ending for long (owner, Dec 3 2026). */}
      {isCancelledStatus(series.status) && (
        <CancelledLabel seasons={series.number_of_seasons} />
      )}

      {/* Not aired yet: "Premieres Dec 18" where the ratings would be. The day
          is the render day; the viewer's own day takes over after mount. A
          series never gets "In theaters": with no watch option we say nothing. */}
      <UnreleasedPill
        mediaType="series"
        date={series.first_air_date}
        status={series.status}
        ssrDay={todayString()}
      />

      {/* Ratings (live-updated via SSE when Lambda scrapes fresh data) */}
      <LiveRatings
        initialRatings={displayRatings}
        size="md"
        maxVisible={5}
        mediaType="series"
        tmdbId={series.id}
      />

      {/* Refresh indicator — subtle pulsing dot when enrichment is in progress */}
      <EnrichmentRefreshIndicator />

      {/* Watch Options - using light item props to reduce RSC payload. With no
          option it says "No streaming options yet" (unless a release pill
          explains why) and links down to similar titles. */}
      <WatchOptions
        watchOptions={series.watch_options}
        item={extractWatchOptionsItem(series, false)}
        isMovie={false}
        release={{
          mediaType: "series",
          date: series.first_air_date,
          status: series.status,
          ssrDay: todayString(),
        }}
        similarAnchorId={
          series.recommendations?.results?.length || series.similar?.results?.length
            ? SIMILAR_ANCHOR_ID
            : undefined
        }
      />
    </div>
  );
}

// Async page content - action bar, seasons, overview, galleries, recommendations
async function SeriesContentAsync({ seriesId }: { seriesId: number }) {
  // Fetch series data and AI data in parallel
  const [series, aiData] = await Promise.all([
    getSeries(seriesId),
    getAIDataCached(seriesId, "series"),
  ]);
  if (!series) return null;

  // Convert to legacy format for components that still use it
  const aiSummary = aiData ? aiDataResponseToSummary(aiData) : null;

  // Filter YouTube videos and sort by priority (Trailer > Teaser > etc.) + date
  const youtubeVideos = sortVideos(
    series.videos?.results?.filter((v) => v.site === "YouTube") || []
  );
  const displaySeasons = series.seasons?.filter((s) => s.season_number >= 0) || [];
  // Inline the opening season's episodes (one PG lookup) so they paint with the
  // cached HTML instead of after a client server-action POST on every visit.
  const initialSeasonNumber = getDefaultSeasonNumber(displaySeasons);
  const initialEpisodes =
    displaySeasons.length > 0
      ? await getSeasonEpisodesFromPostgres(series.id, initialSeasonNumber)
      : null;

  return (
    <SeriesTrackingProvider seriesId={series.id}>
      {/* JSON-LD Schema */}
      {/* Single semantic H1 (visually hidden) — see movie page */}
      <h1 className="sr-only">
        {series.name}
        {series.first_air_date ? ` (${series.first_air_date.split("-")[0]})` : ""}
      </h1>

      <SeriesSchema series={series} aiThemes={aiData?.insights?.spoilerFree?.themes} />

      {/* Track this page view for recents */}
      <RecentTracker
        itemId={series.id}
        isMovie={false}
        name={series.name}
        poster_path={series.poster_path}
        backdrop_path={series.backdrop_path}
      />

      {/* Update global media context for AI chat prompts */}
      <MediaContextUpdater
        mediaType="series"
        itemId={series.id}
        title={series.name}
        year={series.first_air_date?.split("-")[0]}
        rating={series.vote_average}
        voteCount={series.vote_count}
        genres={series.genres?.map((g) => g.name)}
        aiQuestions={aiSummary?.aiQuestions}
        postWatchQuestions={aiData?.insights?.spoilerContent?.questions}
        trivia={aiData?.insights?.spoilerContent?.deepDive
          ?.filter((d) => d.subcategory === "trivia" || d.subcategory === "insight")
          .map((d) => d.text)}
        seasonCount={series.number_of_seasons}
        status={series.status}
      />

      {/* Action buttons - Play Trailer, Watchlist, Like/Dislike, Share + QuickTake pills.
          Series progress rides INLINE in this row as a peer of the buttons
          (client island — renders nothing in cached anon HTML). */}
      <MediaActionBar
        itemId={series.id}
        mediaType="series"
        title={series.name}
        posterPath={series.poster_path}
        trailer={extractTrailerData(series.videos)}
        quickTake={aiSummary?.quickTake}
        actionSlot={
          <SeriesProgressInline
            seriesId={series.id}
            seasons={extractSeasonSelectorSeasons(displaySeasons)}
          />
        }
        className="mt-2 md:mt-3"
      />

      {/* Discussion entry — surfaced HIGH (right below the action bar) so it's
          discoverable near the hero. Cacheable baseline; the client island
          upgrades to "N new since you watched". Jumps to the inline
          #discussion section lower on the page, links to the dedicated page. */}
      {/* Community entry row — Discussion + Reviews&Ratings as PEER teasers right
          below the action bar (spec §4.3). Both cacheable/anon-tier. */}
      {/* The next (or a just-aired) episode joins this row as a third strip;
          the columns follow the strips that render (grid-flow-col +
          auto-cols-fr), so a series with no news keeps two halves. */}
      <div className="px-4 md:px-8 lg:px-12 mt-3 md:mt-4 grid gap-3 md:grid-flow-col md:auto-cols-fr">
        <Suspense fallback={null}>
          <DiscussionEntryStrip
            anchor={{ type: "series", seriesId: series.id, seasonNumber: null, episodeNumber: null }}
            title={series.name}
          />
        </Suspense>
        <Suspense fallback={null}>
          <ReviewsRatingsEntry mediaType="series" tmdbId={series.id} href="#reviews" />
        </Suspense>
        <EpisodeInfoSection
          nextEpisode={extractLightEpisode(series.next_episode_to_air)}
          lastEpisode={extractLightEpisode(series.last_episode_to_air)}
          seriesId={series.id}
          seriesName={series.name}
          ssrDay={todayString()}
          className="self-start"
        />
      </div>

      {/* Season & Episode Selector - light seasons (no per-season overview/poster) */}
      {displaySeasons.length > 0 && (
        <SeasonSelector
          seriesId={series.id}
          seriesName={series.name}
          seasons={extractSeasonSelectorSeasons(displaySeasons)}
          initialEpisodes={initialEpisodes}
          className="mt-4 md:mt-6"
        />
      )}

      {/* Spotlight pages that refer to this series: a static lookup, nothing when none */}
      <FeatureLinks type="series" id={series.id} className="mt-4 md:mt-5" />

      {/* Overview, cast, and details - using light props to reduce RSC payload by ~80% */}
      <MediaOverview
        item={extractSeriesOverviewProps(series)}
        mediaType="series"
        ssrDay={todayString()}
        aiSummary={extractOverviewAISummary(aiSummary)}
        aiInsights={extractOverviewAIInsights(aiData?.insights)}
      />


      {/* Video Gallery - field-picked to declared Video shape */}
      {youtubeVideos.length > 0 && (
        <VideoGallery
          videos={extractLightVideos(youtubeVideos, 20)}
          mediaId={series.id}
          mediaType="series"
          className="mt-8 md:mt-12"
        />
      )}

      {/* Gallery: stills, posters and logos on a film strip; Save offers downloads and wallpapers */}
      <MediaGallery
        className="mt-8 md:mt-12"
        set={gallerySetFromDetail({
          id: series.id,
          mediaType: "series",
          title: series.name,
          date: series.first_air_date,
          images: series.images,
        })}
      />

      {/* User reviews (published+public only in cached HTML; own review hydrates client-side) */}
      <ReviewsSection
        mediaType="series"
        tmdbId={series.id}
        title={series.name}
        seasons={displaySeasons
          .filter((s) => s.season_number > 0)
          .map((s) => s.season_number)}
        className="mt-8 md:mt-12"
      />

      {/* The curiosities, after what people think: the Deep dive facts,
          then the questions to ask Cue (DESIGN.md -> Title, person and search
          pages -> Page order). Both used to sit right under the overview. */}
      {/* Deep Dive - trivia, insights, behind the scenes with spoiler gating */}
      {aiData?.insights?.spoilerContent?.deepDive &&
        aiData.insights.spoilerContent.deepDive.length > 0 && (
          <DeepDiveSection
            items={aiData.insights.spoilerContent.deepDive}
            className="mt-8 md:mt-12"
            maxCollapsedItems={3}
            mediaId={series.id}
          />
        )}

      {/* AI Questions - clickable prompts that trigger AI chat */}
      {aiSummary?.aiQuestions && aiSummary.aiQuestions.length > 0 && (
        <AIQuestionsSection
          questions={aiSummary.aiQuestions}
          title={series.name}
          year={series.first_air_date?.split("-")[0]}
          tmdbId={series.id}
          className="mt-6 md:mt-8"
        />
      )}

      {/* Live AI sections — when server had no AI data, SSE delivers it with fade-in */}
      {!aiData && (
        <LiveAISections
          title={series.name}
          year={series.first_air_date?.split("-")[0]}
          tmdbId={series.id}
        />
      )}

      {/* Similar - AI-powered embedding similarity with TMDB fallback */}
      <div id={SIMILAR_ANCHOR_ID} className="md:scroll-mt-8">
      <Suspense fallback={<SimilarSectionSkeleton />}>
        <SimilarSection
          itemId={series.id}
          mediaType="series"
          tmdbRecommendations={series.recommendations?.results?.slice(0, 15)}
          tmdbSimilar={series.similar?.results?.slice(0, 15)}
          className="mt-8 md:mt-12"
        />
      </Suspense>
      </div>

      {/* Discussion — series-level anchor; links to per-episode threads.
          Anon tier + locked teaser are ISR-safe; gated tier hydrates client-side. */}
      <Suspense fallback={null}>
        <DiscussionSection
          anchor={{ type: "series", seriesId: series.id, seasonNumber: null, episodeNumber: null }}
          starters={[]}
          className="mt-8 md:mt-12"
          viewAllHref={discussionsHref(
            { type: "series", seriesId: series.id, seasonNumber: null, episodeNumber: null },
            series.name
          )}
        >
          <EpisodeThreadsLink seriesId={series.id} seriesName={series.name} />
        </DiscussionSection>
      </Suspense>
    </SeriesTrackingProvider>
  );
}

function EpisodeThreadsLink({
  seriesId,
  seriesName,
}: {
  seriesId: number;
  seriesName: string;
}) {
  return (
    <NextLink
      href={`${getMediaPath("series", seriesId, seriesName)}/discuss/s1e1`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-10"
    >
      Browse per-episode discussions →
    </NextLink>
  );
}

export default async function SeriesPage({ params, searchParams }: SeriesPageProps) {
  const { params: routeParams } = await params;

  // Per-episode discussion branch (Task 13) — same catch-all, no dynamic APIs.
  const discuss = parseDiscussParams(routeParams);
  if (discuss) return <EpisodeDiscussPage params={discuss} />;

  // Dedicated series discussions index page branch (trailing `discussions`).
  const discussionsSeriesId = parseSeriesDiscussions(routeParams);
  if (discussionsSeriesId !== null) return <SeriesDiscussionsView seriesId={discussionsSeriesId} />;

  const seriesId = routeParams[0];
  const id = parseInt(seriesId, 10);

  if (isNaN(id)) {
    notFound();
  }

  // E2E test trigger: throw an error to test error boundary.
  // The NODE_ENV gate must wrap the `await searchParams` itself — unwrapping
  // searchParams opts the route out of ISR, so production must never touch it.
  if (process.env.NODE_ENV !== "production") {
    const { __e2e_error } = await searchParams;
    if (__e2e_error === "true") {
      throw new Error("E2E Test Error: Simulated error for error boundary testing");
    }
  }

  // Pinned hero art of an authored title look (sync registry lookup, title data only).
  const pinned = lookImages(getTitleLook("series", id));

  // Hero images render IMMEDIATELY - just needs the ID
  // CDN URLs are deterministic: /series/{id}/backdrop.webp, /series/{id}/logo.webp
  // Content loads via Suspense while images are already loading/visible
  // HeroMediaProvider enables shells to receive TMDB fallback data from async content
  return (
    <>
      <ImagePreloader seriesId={id} pinned={pinned} />

      <HeroMediaProvider>
        <EnrichmentProvider mediaType="series" mediaId={id}>
          <article className="pb-12" data-title-theme={titleThemeScope("series", id)}>
            {/* Hero section - backdrop & logo render IMMEDIATELY with just ID
                Mobile: Image with aspect ratio, content below (centered)
                Desktop: Image fills container, content overlays at bottom */}
            <section className="relative">
              {/* Per-title colors + hero ambience (experiment; title data only, ISR-safe) */}
              <Suspense fallback={null}>
                <TitleTheme
                  mediaType="series"
                  id={id}
                  title={getSeries(id)}
                  ai={getAIDataCached(id, "series")}
                />
              </Suspense>
              <div className="hero-container relative w-full overflow-hidden">
                {/* viewTransitionName opts this hero into the detail↔discussions
                    shared-element morph (matched on the discussions page's hero
                    band). Other HeroBackdropShell usages omit it → no morph. */}
                <HeroBackdropShell
                  mediaId={id}
                  mediaType="series"
                  exactSrc={pinned.backdropSrc}
                  focal={pinned.focal}
                  overlay="light"
                  viewTransitionName="hero-backdrop"
                >
                  {/* Content container
                      Mobile: centered, normal document flow (below image)
                      Desktop: fills the shell's overlay wrapper, bottom-anchored.
                      md:h-full (not md:absolute): when the shell collapses to its
                      compact no-backdrop layout, this must flow at natural height. */}
                  <div className="flex flex-col items-center text-center md:items-start md:text-left md:h-full md:flex md:flex-col md:justify-end md:px-8 lg:px-12">
                    <TitleSkinSlot mediaType="series" id={id} />
                    <Suspense fallback={null}>
                      <TitleStage mediaType="series" id={id} title={getSeries(id)} ai={getAIDataCached(id, "series")} />
                    </Suspense>
                    {/* Logo renders immediately with just ID */}
                    <div className="mb-3 md:mb-6 lg:mb-8">
                      <HeroLogoShell
                        mediaId={id}
                        mediaType="series"
                        exactSrc={pinned.logoSrc}
                        scale={pinned.logoScale}
                        width={pinned.logoWidth}
                        viewTransitionName="hero-logo"
                        className="max-w-[calc(260px*var(--logo-scale,1))] sm:max-w-[calc(320px*var(--logo-scale,1))] md:max-w-[calc(500px*var(--logo-scale,1))] lg:max-w-[calc(600px*var(--logo-scale,1))] max-h-[calc(80px*var(--logo-scale,1))] sm:max-h-[calc(100px*var(--logo-scale,1))] md:max-h-[calc(160px*var(--logo-scale,1))] lg:max-h-[calc(180px*var(--logo-scale,1))]"
                      />
                    </div>

                    {/* Genres, ratings, watch options load via Suspense */}
                    <Suspense fallback={<HeroContentSkeleton />}>
                      <HeroContentAsync seriesId={id} />
                    </Suspense>
                  </div>
                </HeroBackdropShell>
              </div>
            </section>

            {/* Rest of page content loads via Suspense */}
            <Suspense fallback={<PageContentSkeleton />}>
              <SeriesContentAsync seriesId={id} />
            </Suspense>
          </article>
        </EnrichmentProvider>
      </HeroMediaProvider>
    </>
  );
}
