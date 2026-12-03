import type { Metadata } from "next";
import { SITE_URL } from "@/lib/constants";

// ISR: Revalidate every 4 hours (matches trending/discover cache TTL)
// The personal sections are client islands (POST actions / the user store after hydration).
export const revalidate = 14400;

// Self-canonical for the homepage only — the root layout deliberately carries
// no `alternates` (inheritance leaked the home canonical onto every route).
export const metadata: Metadata = {
  alternates: {
    canonical: SITE_URL,
  },
};
import { getTrending } from "@/server/actions/trending";
import { getHomeRowsData } from "@/server/services/home-rows";
import { HeroCarousel } from "@/components/features/movie/hero-carousel";
import { DeferArtUntilLoad } from "@/components/features/home/defer-art";
import {
  ContinueWatchingSection,
  RecentVisitsSection,
  TopicPills,
  MoodCards,
  GettingStartedStrip,
} from "@/components/features/home";
import { RewatchSection } from "@/components/features/home/rewatch-section";
import { ForYouSection } from "@/components/features/home/for-you-section";
import { SpotlightSection } from "@/components/features/features/spotlight-preview";
import { TrailerTheater } from "@/components/features/home/rows/trailer-theater";
import { ExpandingRow, LandscapeDetails } from "@/components/features/home/rows/rich-cards";
import { DailyPick } from "@/components/features/home/rows/daily-pick";
import {
  Anniversaries,
  Billboards,
  HomeBand,
  HomeChapter,
  PeopleRow,
  ReleaseCalendar,
  TheaterMarquee,
  TopTen,
} from "@/components/features/home/rows/rows";
import { JustAdded } from "@/components/features/home/rows/just-added";
import { listHeroFeatures, listSpotlight, toFeatureCard } from "@/lib/features/registry";
import { PAGE_PADDING_X } from "@/lib/design";
import { buildBrowseUrl } from "@/lib/discover";
import { todayString } from "@/lib/release-state";
import { getPopularTopics } from "@/lib/topics";
import { cn } from "@/lib/utils";

/**
 * The home page (DESIGN.md -> Home page). Below the hero the page has no side
 * padding: every section pads itself (`PAD`), so rows run to the screen edge.
 * Sections are grouped into chapters, no two neighbours share a card shape, and
 * no section is taller than about 430px.
 */
const PAD = PAGE_PADDING_X;

export default async function HomePage() {
  const [trending, rows] = await Promise.all([getTrending(), getHomeRowsData()]);

  // Spotlight (universe guides, year in review): static registry data and the
  // generated snapshot, no fetch.
  const spotlightFeatures = listSpotlight();
  const heroFeatureSlides = listHeroFeatures().map(toFeatureCard);
  const popularTopics = getPopularTopics();

  const moviesHref = buildBrowseUrl({ media_type: "movie", sort_by: "popularity.desc" });
  const seriesHref = buildBrowseUrl({ media_type: "tv", sort_by: "popularity.desc" });
  const upcomingHref = buildBrowseUrl({
    media_type: "movie",
    sort_by: "primary_release_date.asc",
    "primary_release_date.gte": rows.day,
  });

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Movie Browser",
    url: "https://themoviebrowser.com",
    description:
      "Track, discover and find where to watch TV shows and movies. Browse trending content, create watchlists, and get personalized recommendations.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        // /search reads ?q (search/page.tsx); /browse ignores it — never point here at /browse
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      {/* Hero Section */}
      {trending.allItems.length > 0 && (
        <HeroCarousel
          items={trending.allItems}
          heroEnhancedData={trending.heroEnhancedData}
          featureSlides={heroFeatureSlides}
          // The render day, for the hero's release pills; the client takes over
          // with the viewer's own day after mount (this page is cached for 4h).
          ssrDay={todayString()}
          className="mb-6"
        />
      )}

      {/* Single semantic H1 for SEO (visually hidden — the hero carousel is the
          visual headline). Gives crawlers a clear page topic. */}
      <h1 className="sr-only">The Movie Browser — Discover trending movies and TV shows</h1>

      {/* Everything below the hero holds its art until the page has loaded, so the
          hero image (the LCP) has the connection to itself (use-after-page-load.ts). */}
      <DeferArtUntilLoad>
        <div className="space-y-16 pb-16 md:space-y-20">
          {/* Spotlight, then the viewer's own rows around tonight's pick. The
            personal sections are client islands that render nothing for guests
            and nothing in this cached HTML (DESIGN.md -> Home page -> Your rows).
            Shapes alternate: backdrops, the pick, posters, backdrops, posters. */}
          <div className={cn("space-y-10", PAD)}>
            <SpotlightSection features={spotlightFeatures} />
            <GettingStartedStrip />
            <ContinueWatchingSection />
            {rows.pick && (
              <DailyPick item={rows.pick} alternates={rows.pickAlternates} ssrDay={rows.day} />
            )}
            <ForYouSection />
            <RewatchSection />
            <RecentVisitsSection />
            <TopicPills topics={popularTopics} />
          </div>

          <HomeChapter label="This week">
            <TopTen items={rows.topTen} pad={PAD} />
            {rows.trailers.length > 0 && (
              <HomeBand>
                <TrailerTheater trailers={rows.trailers} ssrDay={rows.day} pad={PAD} />
              </HomeBand>
            )}
            <Billboards
              title="Trending series"
              items={rows.trendingSeries}
              seeAllHref={seriesHref}
              pad={PAD}
            />
          </HomeChapter>

          <HomeChapter label="Out now">
            {rows.theaterLead && (
              <TheaterMarquee
                lead={rows.theaterLead}
                rest={rows.theaterRest}
                seeAllHref={moviesHref}
                pad={PAD}
              />
            )}
            {/* Just added (grouped posters) sits between the two backdrop sections, and
              Streaming now (large backdrops) next to Coming soon (dated posters), so
              no two neighbours share a shape. */}
            <JustAdded lists={rows.justAdded} pad={PAD} />
            <LandscapeDetails
              title="Streaming now"
              items={rows.streamable}
              ssrDay={rows.day}
              pad={PAD}
            />
          </HomeChapter>

          <HomeChapter label="Coming up">
            <ReleaseCalendar items={rows.upcoming} seeAllHref={upcomingHref} pad={PAD} />
          </HomeChapter>

          <HomeChapter label="More to explore">
            <ExpandingRow
              title="Trending films"
              items={rows.trendingFilms}
              ssrDay={rows.day}
              pad={PAD}
            />
            <div className={PAD}>
              <MoodCards />
            </div>
            <PeopleRow people={rows.people} pad={PAD} />
            <Anniversaries items={rows.anniversaries} pad={PAD} />
          </HomeChapter>
        </div>
      </DeferArtUntilLoad>
    </div>
  );
}
