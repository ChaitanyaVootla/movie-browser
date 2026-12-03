"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Image from "next/image";
import { Play, Eye, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { useAnalytics } from "@/hooks/use-analytics";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatViewCount, formatDuration } from "@/lib/youtube-utils";
import { VideoStats, VideoStatsSkeleton } from "./video-stats";
import { VideoComments } from "./video-comments";
import type { Video, YouTubeVideoStats, YouTubeComment } from "@/types";

interface VideoGalleryProps {
  videos: Video[];
  /** TMDB ID of movie or series (enables PostgreSQL-backed YouTube caching) */
  mediaId?: number;
  /** Type of media (enables PostgreSQL-backed YouTube caching) */
  mediaType?: "movie" | "series";
  className?: string;
}

// Video metadata from YouTube API
interface VideoMetadata {
  viewCount: number;
  likeCount: number;
  dislikeCount: number;
  duration: string;
  title: string;
  channelThumbnail?: string;
}

interface FullVideoData {
  stats: YouTubeVideoStats | null;
  comments: {
    comments: YouTubeComment[];
    totalCount: number;
    nextPageToken?: string;
  };
}

// Import and re-export sortVideos from shared utility
import { sortVideos } from "@/lib/video-utils";
export { sortVideos };

// Get unique video types for filtering
function getVideoTypes(videos: Video[]): string[] {
  const types = new Set(videos.map((v) => v.type));
  return ["All", ...Array.from(types)];
}

/**
 * YouTube does NOT 404 the thumbnail of a deleted / private / region-removed
 * video in a way the browser treats as an error: `img.youtube.com/vi/<id>/
 * mqdefault.jpg` answers with a 120×90 grey "missing" placeholder image, so
 * `onError` never fires and the tile renders as a blank grey/black box. Real
 * thumbnails are far wider (mqdefault 320×180, hqdefault 480×360), so a
 * decoded width of ≤120px identifies the placeholder.
 */
export function isYouTubePlaceholderThumb(img: HTMLImageElement): boolean {
  return img.naturalWidth > 0 && img.naturalWidth <= 120;
}

interface VideoThumbnailProps {
  video: Video;
  isActive: boolean;
  onClick: () => void;
  /** The video is gone on YouTube (placeholder or failed thumbnail): drop its tile. */
  onUnavailable: (key: string) => void;
  metadata?: VideoMetadata;
}

/**
 * One tile, ONE markup for both breakpoints: a 16:9 thumbnail with the title
 * (two lines) and one meta line under it. A 160px card in the mobile strip, a
 * cell of the queue grid beside the stage from `md`. (It used to be rendered
 * twice, in `hidden md:flex` + `md:hidden` blocks — see the pwa-mobile rule on
 * duplicating elements across CSS-hidden layouts.)
 *
 * Hover only signals "clickable" (play disc, brighter art); selection is a
 * click / tap / Enter, and the chosen tile keeps a brand ring.
 */
function VideoThumbnail({ video, isActive, onClick, onUnavailable, metadata }: VideoThumbnailProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className="group flex-shrink-0 w-[160px] md:w-auto flex flex-col gap-1.5 rounded-lg text-left"
    >
      {/* Thumbnail */}
      <div
        className={cn(
          "relative w-full flex-shrink-0 aspect-video rounded-lg overflow-hidden bg-muted transition-shadow duration-200",
          isActive && "ring-2 ring-brand"
        )}
      >
        <Image
          src={`https://img.youtube.com/vi/${video.key}/mqdefault.jpg`}
          onLoad={(e) => {
            if (isYouTubePlaceholderThumb(e.currentTarget)) onUnavailable(video.key);
          }}
          onError={() => onUnavailable(video.key)}
          alt={video.name}
          fill
          className={cn(
            "object-cover transition-[filter] duration-200",
            isActive ? "brightness-75" : "group-hover:brightness-110"
          )}
          sizes="(max-width: 767px) 160px, 240px"
          loading="lazy"
          unoptimized
        />
        {/* Play disc: the chosen tile always, the others on hover (pointer devices) */}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center transition-opacity duration-200",
            isActive ? "opacity-100" : "hidden md:flex opacity-0 group-hover:opacity-100"
          )}
        >
          <div className="rounded-full bg-white/90 p-1.5">
            <Play className="h-3 w-3 text-black fill-black" />
          </div>
        </div>
        {/* Duration badge - bottom right */}
        {metadata?.duration && (
          <Badge
            variant="secondary"
            className="absolute bottom-1 right-1 text-[9px] px-1 py-0 bg-black/80 text-white border-0 font-mono"
          >
            {formatDuration(metadata.duration)}
          </Badge>
        )}
        {/* Type badge - bottom left */}
        <Badge
          variant="secondary"
          className="absolute bottom-1 left-1 text-[9px] px-1 py-0 bg-black/70 text-white border-0"
        >
          {video.type}
        </Badge>
      </div>

      {/* Info: the title (two lines) and one meta line */}
      <div className="min-w-0 px-0.5">
        <p
          className={cn(
            "text-sm font-medium leading-5 line-clamp-2 transition-colors",
            isActive ? "text-brand" : "text-foreground group-hover:text-brand"
          )}
        >
          {metadata?.title || video.name}
        </p>
        <p className="mt-0.5 min-h-4 truncate text-xs text-muted-foreground">
          {isActive ? (
            "Now showing"
          ) : metadata?.viewCount ? (
            <>
              <Eye className="mr-1 inline h-3 w-3 align-[-2px]" />
              {formatViewCount(metadata.viewCount)} views
            </>
          ) : null}
        </p>
      </div>
    </button>
  );
}

/**
 * Click-to-play facade for the main player. The YouTube embed (player_embed
 * base.js + ytembeds, ~2.5MB of decoded JS) is NOT loaded until the viewer
 * asks for it — the section sits far below the fold and most visitors never
 * press play. A thumbnail + play button stands in until then (perf audit Oct
 * 2026: every detail view eagerly loaded the player, TWICE on mobile, back
 * when the desktop and mobile layouts each had their own player slot).
 */
/**
 * The stage still: `maxresdefault` (1280×720) first, because the stage is up
 * to 800px wide and `hqdefault` is 480×360 (a 4:3 frame with letterbox bars,
 * i.e. 480×270 of picture: shown 1.7× its size). Not every video has a maxres
 * still; YouTube answers a missing one with its 120×90 placeholder (or an
 * error), and then we drop to `hqdefault`. Only a placeholder at that level
 * means the video itself is gone.
 */
export const STAGE_STILLS = ["maxresdefault", "hqdefault"] as const;

function PlayerFacade({
  video,
  onPlay,
  onUnavailable,
}: {
  video: Video;
  onPlay: () => void;
  onUnavailable: (key: string) => void;
}) {
  // Which still failed for which video: keyed, so a switch starts at maxres again.
  const [fallback, setFallback] = useState<{ key: string; level: number }>({
    key: video.key,
    level: 0,
  });
  const level = fallback.key === video.key ? fallback.level : 0;
  const still = STAGE_STILLS[level];
  const fail = () => {
    if (level + 1 < STAGE_STILLS.length) setFallback({ key: video.key, level: level + 1 });
    else onUnavailable(video.key);
  };

  return (
    <button
      type="button"
      onClick={onPlay}
      // Negative offset: the frame is overflow-hidden, so the default outside
      // focus ring would be clipped away entirely.
      className="group absolute inset-0 w-full h-full focus-visible:-outline-offset-4"
      aria-label={`Play ${video.name}`}
    >
      <Image
        key={`${video.key}-${still}`}
        src={`https://i.ytimg.com/vi/${video.key}/${still}.jpg`}
        onLoad={(e) => {
          if (isYouTubePlaceholderThumb(e.currentTarget)) fail();
        }}
        onError={fail}
        alt=""
        fill
        className="object-cover animate-in fade-in duration-300 motion-reduce:animate-none"
        sizes="(max-width: 768px) 100vw, 800px"
        loading="lazy"
        unoptimized
      />
      <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
        <span className="rounded-full bg-white/90 p-4 shadow-lg group-hover:scale-110 transition-transform">
          <Play className="h-6 w-6 text-black fill-black" />
        </span>
      </span>
    </button>
  );
}

export function VideoGallery({ videos, mediaId, mediaType, className }: VideoGalleryProps) {
  const { trackTrailerPlay } = useAnalytics();
  const wakeLock = useWakeLock();
  const [currentVideo, setCurrentVideo] = useState<Video | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // ONE layout for both breakpoints (responsive classes, no `hidden md:flex` +
  // `md:hidden` twins), so there is exactly one player slot and one thumbnail
  // list. Tailwind `hidden` is `display:none`, which does NOT unload an iframe
  // or stop its audio: the old twin layouts once played two YouTube players at
  // once (double audio, Aug 2026). See .claude/rules/pwa-mobile.md.
  const [filter, setFilter] = useState("All");
  const [showComments, setShowComments] = useState(false);
  // Keys of videos YouTube no longer serves (deleted/private): their tiles are dropped.
  const [unavailableKeys, setUnavailableKeys] = useState<ReadonlySet<string>>(() => new Set());
  const markUnavailable = useCallback((key: string) => {
    setUnavailableKeys((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  }, []);

  // YouTube metadata state
  const [videoMetadata, setVideoMetadata] = useState<Map<string, VideoMetadata>>(new Map());
  const [activeVideoData, setActiveVideoData] = useState<FullVideoData | null>(null);
  const [isLoadingActive, setIsLoadingActive] = useState(false);

  // Filter only YouTube videos (metadata is fetched for all of them, once)
  const youtubeVideos = useMemo(
    () => sortVideos(videos.filter((v) => v.site === "YouTube")),
    [videos]
  );

  const liveVideos = useMemo(
    () => youtubeVideos.filter((v) => !unavailableKeys.has(v.key)),
    [youtubeVideos, unavailableKeys]
  );

  const videoTypes = useMemo(() => getVideoTypes(liveVideos), [liveVideos]);
  // A type whose every video turned out to be gone disappears from the chips.
  const activeFilter = videoTypes.includes(filter) ? filter : "All";

  const filteredVideos = useMemo(
    () =>
      activeFilter === "All" ? liveVideos : liveVideos.filter((v) => v.type === activeFilter),
    [liveVideos, activeFilter]
  );

  // Keep screen on during video playback
  useEffect(() => {
    if (isPlaying) {
      wakeLock.request();
    } else {
      wakeLock.release();
    }
  }, [isPlaying]); // eslint-disable-line react-hooks/exhaustive-deps

  // Initialize with first (still available) video
  const activeVideo: Video | undefined =
    (currentVideo && !unavailableKeys.has(currentVideo.key) ? currentVideo : undefined) ??
    filteredVideos[0];

  // Fetch batch metadata for all videos
  const fetchBatchMetadata = useCallback(
    async (videoIds: string[]) => {
      if (videoIds.length === 0) return;

      try {
        // Build URL with optional PostgreSQL-backed params
        const params = new URLSearchParams({ videoIds: videoIds.join(",") });
        if (mediaId && mediaType) {
          params.set("mediaId", String(mediaId));
          params.set("mediaType", mediaType);
        }

        const response = await fetch(`/api/youtube?${params.toString()}`);
        if (response.ok) {
          const data = await response.json();
          if (data.videos) {
            setVideoMetadata(new Map(Object.entries(data.videos)));
          }
        }
      } catch (error) {
        console.error("Failed to fetch video metadata:", error);
      }
    },
    [mediaId, mediaType]
  );

  // Fetch full data for active video (stats, dislikes, comments)
  const fetchActiveVideoData = useCallback(
    async (videoId: string) => {
      setIsLoadingActive(true);
      try {
        // Build URL with optional PostgreSQL-backed params
        const params = new URLSearchParams({ videoId });
        if (mediaId && mediaType) {
          params.set("mediaId", String(mediaId));
          params.set("mediaType", mediaType);
        }

        const response = await fetch(`/api/youtube?${params.toString()}`);
        if (response.ok) {
          const data = await response.json();
          setActiveVideoData(data);
        }
      } catch (error) {
        console.error("Failed to fetch active video data:", error);
      } finally {
        setIsLoadingActive(false);
      }
    },
    [mediaId, mediaType]
  );

  // Fetch metadata for all videos on mount
  useEffect(() => {
    const videoIds = youtubeVideos.map((v) => v.key);
    if (videoIds.length > 0) {
      fetchBatchMetadata(videoIds);
    }
  }, [youtubeVideos, fetchBatchMetadata]);

  // Fetch full data when active video changes
  useEffect(() => {
    if (activeVideo?.key) {
      fetchActiveVideoData(activeVideo.key);
    }
  }, [activeVideo?.key, fetchActiveVideoData]);

  if (!activeVideo) return null;

  const handleVideoSelect = (video: Video) => {
    if (mediaId && mediaType) {
      trackTrailerPlay(mediaId, mediaType, video.name);
    }
    setCurrentVideo(video);
    setIsPlaying(true); // Autoplay when user explicitly selects a video
    setActiveVideoData(null);
  };

  // Facade click: play the video already shown in the main slot.
  const handlePlayActive = () => handleVideoSelect(activeVideo);

  // Get stats for active video
  const activeStats = activeVideoData?.stats;
  const activeComments = activeVideoData?.comments?.comments || [];

  return (
    <section className={cn("space-y-4", className)}>
      {/* Heading (with the YouTube mark) and the type filter */}
      <div className="flex items-center justify-between gap-4 px-4 md:px-8 lg:px-12">
        <div className="flex shrink-0 items-center gap-3">
          <SectionHeading>Videos</SectionHeading>
          <Image
            src="/images/youtube.svg"
            alt="From YouTube"
            width={72}
            height={16}
            className="h-4 opacity-80"
            style={{ width: "auto" }}
          />
        </div>
        {videoTypes.length > 2 && (
          <ScrollArea className="min-w-0 max-w-[60%]">
            <div className="flex gap-2">
              {videoTypes.map((type) => (
                <Button
                  key={type}
                  variant={activeFilter === type ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={activeFilter === type}
                  className="h-10 md:h-8 px-3 text-xs shrink-0"
                  onClick={() => setFilter(type)}
                >
                  {type}
                </Button>
              ))}
            </div>
            <ScrollBar orientation="horizontal" className="invisible" />
          </ScrollArea>
        )}
      </div>

      {/* Phones: the stage, then a horizontal strip of tiles.
          From md: the stage (800×450 at most, the home trailer stage's cap) and
          beside it the queue, a grid of tiles exactly the stage column's height
          (absolute inside its flex cell, so the stage sets the row height) that
          scrolls inside, so wide screens show more trailers, not a bigger one. */}
      <div className="flex flex-col gap-4 md:flex-row md:gap-6 md:px-8 lg:px-12">
        {/* Stage */}
        <div className="min-w-0 px-4 md:px-0 md:w-[55%] lg:w-[60%] md:max-w-[800px] md:shrink-0">
          <div className="relative aspect-video rounded-lg md:rounded-xl overflow-hidden bg-black">
            {/* The iframe mounts only once the viewer presses play (facade
                until then), in the gallery's single player slot. */}
            {isPlaying ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.key}?rel=0&autoplay=1`}
                loading="lazy"
                title={activeVideo.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            ) : (
              <PlayerFacade
                video={activeVideo}
                onPlay={handlePlayActive}
                onUnavailable={markUnavailable}
              />
            )}
          </div>

          {/* Video info with stats */}
          <div className="mt-2 space-y-2 md:space-y-1.5">
            <h3 className="font-medium line-clamp-1 text-sm md:text-base">{activeVideo.name}</h3>

            {isLoadingActive ? (
              <VideoStatsSkeleton />
            ) : activeStats ? (
              <VideoStats
                viewCount={activeStats.viewCount}
                likeCount={activeStats.likeCount}
                dislikeCount={activeStats.dislikeCount}
                commentCount={activeStats.commentCount}
                publishedAt={activeStats.publishedAt}
                channelTitle={activeStats.channelTitle}
                channelThumbnail={activeStats.channelThumbnail}
              />
            ) : null}

            {/* YouTube comments: desktop only, and only on request. Under the
                stage they were a 165px box of text on every title page. */}
            {activeComments.length > 0 && (
              <div className="hidden md:block">
                {showComments ? (
                  <VideoComments comments={activeComments} isLoading={isLoadingActive} />
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3 h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setShowComments(true)}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Comments from YouTube
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Queue: horizontal strip on phones, a scrolling grid beside the stage from md */}
        <div className="min-w-0 md:relative md:flex-1">
          <div
            data-testid="video-thumbnails"
            className={cn(
              "flex gap-3 overflow-x-auto scrollbar-thin touch-manipulation px-4 pb-4",
              "md:absolute md:inset-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] md:content-start md:gap-x-3 md:gap-y-4",
              "md:overflow-x-hidden md:overflow-y-auto md:px-0 md:pr-2 md:pb-0"
            )}
          >
            {filteredVideos.map((video) => (
              <VideoThumbnail
                key={video.id ?? video.key}
                video={video}
                isActive={video.key === activeVideo.key}
                onClick={() => handleVideoSelect(video)}
                onUnavailable={markUnavailable}
                metadata={videoMetadata.get(video.key)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Compact version for use in scrollers (if needed elsewhere)
export function VideoCard({ video, onClick }: { video: Video; onClick: () => void }) {
  const thumbnailUrl = `https://img.youtube.com/vi/${video.key}/mqdefault.jpg`;
  // Deleted/private video: render nothing rather than a blank tile.
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) return null;

  return (
    <button
      onClick={onClick}
      className="group relative flex-shrink-0 w-[180px] md:w-[220px] text-left"
    >
      <div className="relative aspect-video rounded-lg overflow-hidden">
        <Image
          src={thumbnailUrl}
          onLoad={(e) => {
            if (isYouTubePlaceholderThumb(e.currentTarget)) setUnavailable(true);
          }}
          onError={() => setUnavailable(true)}
          alt={video.name}
          fill
          className="object-cover transition-transform group-hover:scale-105"
          sizes="220px"
          unoptimized
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
          <div className="rounded-full bg-red-600/90 p-2 group-hover:scale-110 transition-transform">
            <Play className="h-4 w-4 text-white fill-white" />
          </div>
        </div>
        <Badge
          variant="secondary"
          className="absolute bottom-1.5 left-1.5 text-[10px] px-1.5 py-0 bg-black/70 text-white border-0"
        >
          {video.type}
        </Badge>
      </div>
      <p className="mt-1.5 text-xs line-clamp-2 group-hover:text-brand transition-colors">
        {video.name}
      </p>
    </button>
  );
}
