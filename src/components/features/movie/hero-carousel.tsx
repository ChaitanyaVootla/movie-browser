"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { m } from "framer-motion";
import { cn, getMediaHref } from "@/lib/utils";
import { MediaBackdrop } from "@/components/features/media/media-backdrop";
import { useAfterPageLoad } from "@/hooks/use-after-page-load";
import { HeroContent, heroContainerVariants } from "@/components/features/media/hero-content";
import {
  FeatureHeroBackdrop,
  FeatureHeroContent,
} from "@/components/features/features/feature-hero-slide";
import type { FeatureCardData } from "@/lib/features/registry";
import type { MediaItem, ExternalRating, ProcessedWatchOptions } from "@/types";
import type { WatchOptionsItem } from "@/types/client-props";

/** Enhanced data for hero items from getTrending */
interface HeroItemEnhancedData {
  ratings: ExternalRating[];
  watchOptions: ProcessedWatchOptions;
  /** Light item data for continue watching (pre-extracted) */
  item: WatchOptionsItem;
  /** AI-generated one-liner hook */
  hook?: string;
  /** Countries where JustWatch lists a cinema offer (movies; absent when none) */
  inCinemas?: string[];
}

interface HeroCarouselProps {
  items: MediaItem[];
  /** Enhanced data for hero items, keyed by "{mediaType}:{id}" e.g. "movie:123" or "tv:456" */
  heroEnhancedData?: Record<string, HeroItemEnhancedData>;
  /**
   * Feature pages to show as slides (src/lib/features/registry.ts, `hero`).
   * They go in after the first title, so slide 0 (the LCP image) never changes.
   */
  featureSlides?: FeatureCardData[];
  className?: string;
  /** Duration for each slide in ms */
  slideDuration?: number;
  /**
   * The day the server rendered the page ("YYYY-MM-DD"). The release pills
   * ("Coming Dec 16", "In theaters") use it until mount, then the viewer's own
   * day: the home page is cached for hours (see `useToday`).
   */
  ssrDay?: string;
}

const SWIPE_THRESHOLD = 50; // Minimum distance for swipe
// The first auto-advance is held past the LCP window (CrUX stops recording LCP
// shortly after ~the first seconds without input); advancing at the default 8s
// re-stamped home LCP at 8.3s in prod. Subsequent cycles use slideDuration.
const FIRST_ADVANCE_MS = 10000;


/** A slide is a TMDB title or a feature page. A feature is never dressed up as a title. */
type HeroSlide =
  | { kind: "title"; key: string; item: MediaItem }
  | { kind: "feature"; key: string; feature: FeatureCardData };

function releaseDateOf(item: MediaItem): string | undefined {
  return item.media_type === "movie"
    ? (item as { release_date?: string }).release_date
    : (item as { first_air_date?: string }).first_air_date;
}

function titleOf(item: MediaItem): string {
  return item.media_type === "movie"
    ? (item as unknown as { title: string }).title
    : (item as unknown as { name: string }).name;
}

function buildSlides(items: MediaItem[], features: FeatureCardData[]): HeroSlide[] {
  const titles: HeroSlide[] = items.map((item) => ({
    kind: "title",
    key: `${item.media_type}:${item.id}`,
    item,
  }));
  if (titles.length === 0 || features.length === 0) return titles;
  const extra: HeroSlide[] = features.map((feature) => ({
    kind: "feature",
    key: `feature:${feature.id}`,
    feature,
  }));
  return [titles[0], ...extra, ...titles.slice(1)];
}

export function HeroCarousel({
  items,
  heroEnhancedData,
  featureSlides,
  className,
  slideDuration = 8000,
  ssrDay,
}: HeroCarouselProps) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pointerPaused, setPointerPaused] = useState(false);
  const [keyboardPaused, setKeyboardPaused] = useState(false);
  const isAutoPlaying = !pointerPaused && !keyboardPaused;
  // Key to reset CSS animation when slide changes or autoplay resumes
  const [animationKey, setAnimationKey] = useState(0);
  // False until the first advance or any user interaction (gates FIRST_ADVANCE_MS)
  const [hasCycled, setHasCycled] = useState(false);
  // Touch handling for swipe
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  // The other slides are mounted (and their art fetched) only once the page has
  // loaded, or as soon as the viewer navigates. Measured on production, slow 4G
  // + 4x CPU (Dec 3 2026): slides 2 and 3 requested ~370 KB of backdrops and
  // logos at high priority in the same moment as slide 0's backdrop, which then
  // took 13 s to arrive; nothing advances before FIRST_ADVANCE_MS anyway. False
  // on the server and during hydration (see `useAfterPageLoad`).
  const pageLoaded = useAfterPageLoad();
  const [viewerNavigated, setViewerNavigated] = useState(false);
  const neighboursReady = pageLoaded || viewerNavigated;

  const slides = buildSlides(items, featureSlides ?? []);
  const slideCount = slides.length;
  const current = slides[currentIndex];
  // What the hero surface itself links to: the current title or feature page.
  const title =
    current?.kind === "feature"
      ? current.feature.title
      : current
        ? titleOf(current.item)
        : "";
  const href =
    current?.kind === "feature"
      ? current.feature.href
      : getMediaHref(current?.item.id ?? 0, current?.item.media_type === "movie", title);

  // Slides stay mounted in a window around the current index (±1, wrapping, plus
  // slide 0) so the next backdrop is fetched and paintable BEFORE the swap —
  // swapping to an already-mounted, same-size element can never re-stamp LCP,
  // and slide 0 (the LCP element) is never unmounted. Until the page has loaded
  // the window is slide 0 (and whatever the viewer navigated to) only, so the
  // LCP image does not share the connection with art nobody can see yet.
  const isInWindow = useCallback(
    (index: number) => {
      if (!neighboursReady) return index === 0 || index === currentIndex;
      const len = slideCount;
      if (len <= 4) return true;
      const dist = Math.min(
        (index - currentIndex + len) % len,
        (currentIndex - index + len) % len
      );
      return dist <= 1 || index === 0;
    },
    [slideCount, currentIndex, neighboursReady]
  );

  const goToSlide = useCallback((index: number) => {
    setViewerNavigated(true);
    setHasCycled(true);
    setCurrentIndex(index);
    setAnimationKey((k) => k + 1);
  }, []);

  const goToPrevious = useCallback(() => {
    setViewerNavigated(true);
    setHasCycled(true);
    setCurrentIndex((prev) => (prev === 0 ? slideCount - 1 : prev - 1));
    setAnimationKey((k) => k + 1);
  }, [slideCount]);

  const goToNext = useCallback(() => {
    setViewerNavigated(true);
    setHasCycled(true);
    setCurrentIndex((prev) => (prev + 1) % slideCount);
    setAnimationKey((k) => k + 1);
  }, [slideCount]);

  // Touch swipe handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    // Pause autoplay while touching
    setPointerPaused(true);
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStartRef.current || slideCount <= 1) {
        setPointerPaused(false);
        setAnimationKey((k) => k + 1);
        return;
      }

      const touchEnd = {
        x: e.changedTouches[0].clientX,
        y: e.changedTouches[0].clientY,
      };

      const dx = touchEnd.x - touchStartRef.current.x;
      const dy = touchEnd.y - touchStartRef.current.y;

      // Only trigger swipe if horizontal movement is greater than vertical
      // and exceeds threshold
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
        if (dx > 0) {
          goToPrevious(); // Swipe right = previous
        } else {
          goToNext(); // Swipe left = next
        }
      }

      touchStartRef.current = null;
      // Resume autoplay
      setPointerPaused(false);
      setAnimationKey((k) => k + 1);
    },
    [slideCount, goToPrevious, goToNext]
  );

  // Auto-advance; the animationKey dep re-arms the timeout after each cycle
  const cycleMs = hasCycled ? slideDuration : Math.max(slideDuration, FIRST_ADVANCE_MS);
  useEffect(() => {
    // Never advance onto a slide whose art has not been requested yet.
    if (!isAutoPlaying || slideCount <= 1 || !neighboursReady) return;

    const timeout = setTimeout(() => {
      setHasCycled(true);
      setCurrentIndex((prev) => (prev + 1) % slideCount);
      setAnimationKey((k) => k + 1);
    }, cycleMs);
    return () => clearTimeout(timeout);
  }, [isAutoPlaying, slideCount, cycleMs, animationKey, neighboursReady]);

  // Pause on hover
  const handleMouseEnter = () => setPointerPaused(true);
  const handleMouseLeave = () => {
    setPointerPaused(false);
    setAnimationKey((k) => k + 1); // Reset animation on resume
  };

  if (slideCount === 0) {
    return null;
  }

  // Navigate to details page (for clickable area)
  /** A click on the hero surface itself (not a nested control / portal). */
  const isSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Don't navigate if clicking on buttons or interactive elements
    if (target.closest("button") || target.closest("a")) return false;
    // Portal content (a dialog opened from inside the hero) bubbles here
    // through the React tree — it is not a click on the hero.
    return e.currentTarget.contains(target);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isSurfaceClick(e)) return;
    // Releasing a text selection (e.g. copying the overview) fires a click.
    if (window.getSelection()?.toString()) return;
    // This is a div[role=link], not an <a>, so emulate open-in-new-tab.
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  };

  return (
    <div
      className={cn("relative cursor-pointer touch-pan-y", className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocusCapture={(event) => setKeyboardPaused(event.target.matches(":focus-visible"))}
      onBlurCapture={() => setKeyboardPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={handleClick}
      onAuxClick={(e) => {
        // Middle-click → new tab, like a real link.
        if (e.button !== 1 || !isSurfaceClick(e)) return;
        window.open(href, "_blank", "noopener");
      }}
      role="link"
      tabIndex={0}
      aria-label={`View ${title || "featured content"}`}
      onKeyDown={(e) => {
        // Only when the hero ITSELF is focused. Enter/Space on a nested
        // button or link bubbles here too; navigating (and preventDefault-ing
        // the key) hijacked those controls' own activation.
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          router.push(href);
        }
      }}
    >
      {/* Hero container - stacked on mobile, overlay on desktop */}
      <div className="hero-container relative w-full overflow-hidden flex flex-col md:block">
        {/* Backdrops: one static layout box, slides stacked inside and crossfaded
            with opacity ONLY. No remount, no scale — a new slide's paint is never
            larger than the previous one, so the swap cannot re-stamp LCP, and the
            layout box never changes (no CLS). */}
        <div className="relative w-full aspect-video md:absolute md:inset-0 md:aspect-auto flex-shrink-0">
          {slides.map((slide, index) => {
            const layerClass = cn(
              "absolute inset-0 transition-opacity duration-700 ease-out",
              index === currentIndex ? "opacity-100" : "opacity-0 pointer-events-none"
            );
            if (slide.kind === "feature") {
              return (
                <div key={slide.key} className={layerClass} aria-hidden={index !== currentIndex}>
                  {isInWindow(index) && (
                    <FeatureHeroBackdrop feature={slide.feature} className="absolute inset-0" />
                  )}
                </div>
              );
            }
            const { item } = slide;
            const slideIsMovie = item.media_type === "movie";
            const slideTitle = titleOf(item);
            return (
              <div key={slide.key} className={layerClass} aria-hidden={index !== currentIndex}>
                {isInWindow(index) && (
                  <MediaBackdrop
                    item={{
                      id: item.id,
                      title: slideIsMovie ? slideTitle : undefined,
                      name: !slideIsMovie ? slideTitle : undefined,
                      backdrop_path: item.backdrop_path,
                    }}
                    mediaType={slideIsMovie ? "movie" : "series"}
                    priority={index === 0}
                    overlay="light"
                    className="absolute inset-0"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Content - stacked below image on mobile, overlay on desktop. Mounted
            slides share one grid cell so the block's height is the max of the
            window (no collapse/regrow shift on swap, unlike mode="wait").
            Mobile spacing is tight on purpose: the dots row below carries its
            own p-3 tap padding, so a bottom pad here (was pb-10) only stacked
            empty space under the hero (DESIGN.md: hero content bottom-anchored). */}
        <div className="relative z-10 bg-black px-4 -mt-8 pb-1 min-h-[160px] md:min-h-0 md:absolute md:inset-0 md:mt-0 md:pb-0 md:bg-transparent flex flex-col justify-end md:px-8 lg:px-12">
          <div className="grid">
            {slides.map((slide, index) => {
              if (!isInWindow(index)) return null;
              const isCurrent = index === currentIndex;
              if (slide.kind === "feature") {
                return (
                  <m.div
                    key={slide.key}
                    variants={heroContainerVariants}
                    initial="hidden"
                    animate={isCurrent ? "visible" : "hidden"}
                    className={cn(
                      // Same cell recipe as the title slides below.
                      "[grid-area:1/1] flex flex-col justify-end md:pb-6 lg:pb-8",
                      !isCurrent && "pointer-events-none"
                    )}
                    aria-hidden={!isCurrent}
                    inert={!isCurrent}
                  >
                    <FeatureHeroContent feature={slide.feature} active={isCurrent} />
                  </m.div>
                );
              }
              const { item } = slide;
              const slideIsMovie = item.media_type === "movie";
              const slideTitle = titleOf(item);
              const enhanced =
                heroEnhancedData?.[`${slideIsMovie ? "movie" : "tv"}:${item.id}`];
              return (
                <m.div
                  key={slide.key}
                  variants={heroContainerVariants}
                  initial="hidden"
                  animate={isCurrent ? "visible" : "hidden"}
                  className={cn(
                    // Bottom-pin content within the cell (all breakpoints) so the
                    // visible slide stays hero-bottom-anchored even when a hidden
                    // sibling is taller. On mobile the cell's spare height then
                    // sits under the backdrop's fade instead of as an empty band
                    // between the slide and the dots.
                    "[grid-area:1/1] flex flex-col justify-end md:pb-6 lg:pb-8",
                    !isCurrent && "pointer-events-none"
                  )}
                  aria-hidden={!isCurrent}
                  inert={!isCurrent}
                >
                  <HeroContent
                    itemId={item.id}
                    title={slideTitle}
                    mediaType={slideIsMovie ? "movie" : "series"}
                    ratings={enhanced?.ratings}
                    voteAverage={item.vote_average || 0}
                    watchOptions={enhanced?.watchOptions}
                    hook={enhanced?.hook}
                    releaseDate={releaseDateOf(item)}
                    ssrDay={ssrDay}
                    cinemaCountries={enhanced?.inCinemas}
                    item={
                      enhanced?.item || {
                        id: item.id,
                        title: slideIsMovie ? slideTitle : undefined,
                        name: !slideIsMovie ? slideTitle : undefined,
                        poster_path: item.poster_path,
                        backdrop_path: item.backdrop_path,
                      }
                    }
                    animate={false} // Parent handles animation
                    priority={index === 0}
                  />
                </m.div>
              );
            })}
          </div>
        </div>

        {/* Progress dots - centered below content on mobile, right-aligned on desktop */}
        <div className="relative z-20 flex justify-center pb-1 bg-black md:bg-transparent md:absolute md:bottom-6 md:pb-0 md:right-8 lg:right-12">
          <div className="flex gap-0 items-center">
            {slides.map((slide, index) => (
              <button
                key={slide.key}
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide(index);
                }}
                className="p-3"
                aria-label={`Go to slide ${index + 1}`}
              >
                <span
                  className={cn(
                    "block h-2.5 rounded-full transition-all duration-300 relative overflow-hidden",
                    index === currentIndex
                      ? "w-10 bg-white/30"
                      : "w-2.5 bg-white/25 hover:bg-white/50"
                  )}
                >
                  {/* Progress fill - neutral white */}
                  {index === currentIndex && isAutoPlaying && (
                    <m.span
                      key={animationKey}
                      className="absolute inset-y-0 left-0 bg-white/70 rounded-full"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{
                        duration: cycleMs / 1000,
                        ease: "linear",
                      }}
                    />
                  )}
                  {/* Static fill when paused */}
                  {index === currentIndex && !isAutoPlaying && (
                    <span className="absolute inset-y-0 left-0 bg-white/70 rounded-full w-1/2" />
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
