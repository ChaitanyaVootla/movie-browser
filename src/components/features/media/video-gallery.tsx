"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Image from "next/image";
import { Play, Eye, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { PAGE_PADDING_X } from "@/lib/design";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { useAnalytics } from "@/hooks/use-analytics";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatViewCount, formatDuration, formatRelativeTime } from "@/lib/youtube-utils";
import { VideoComments } from "./video-comments";
import { TheaterLayout } from "./theater/theater-layout";
import {
  THEATER_CAPTION_COPY,
  THEATER_QUEUE_ACTIVE,
  THEATER_QUEUE_CONTROL,
  THEATER_QUEUE_IDLE,
  THEATER_QUEUE_ITEM,
  THEATER_QUEUE_LINE,
  THEATER_QUEUE_LIST,
  THEATER_QUEUE_TEXT,
  THEATER_QUEUE_THUMB,
  THEATER_QUEUE_TITLE,
} from "./theater/theater-classes";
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
  isPlaying: boolean;
  onClick: () => void;
  /** The video is gone on YouTube (placeholder or failed thumbnail): drop its tile. */
  onUnavailable: (key: string) => void;
  metadata?: VideoMetadata;
}

/**
 * One queue entry, in the shared theater shapes (`theater/theater-classes.ts`,
 * the same as the home page's trailer queue): a card in the phone strip, a row
 * in the narrow "up next" column, a card in the wide one. ONE markup for every
 * width (it used to be rendered twice, in `hidden md:flex` + `md:hidden` blocks:
 * see the pwa-mobile rule on duplicating elements across CSS-hidden layouts).
 *
 * Hover only brightens; selection is a click / tap / Enter. The chosen entry is
 * `bg-muted`, its thumbnail dimmed under the play disc, its line "Now showing".
 */
function VideoThumbnail({ video, isActive, isPlaying, onClick, onUnavailable, metadata }: VideoThumbnailProps) {
  return (
    <li className={THEATER_QUEUE_ITEM}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isActive}
        className={cn(THEATER_QUEUE_CONTROL, isActive ? THEATER_QUEUE_ACTIVE : THEATER_QUEUE_IDLE)}
      >
        <span className={THEATER_QUEUE_THUMB}>
          {/* hqdefault (480×360 with letterbox bars, cropped away by object-cover):
              a card in the wide grid is up to 480px, past mqdefault's 320. */}
          <Image
            src={`https://img.youtube.com/vi/${video.key}/hqdefault.jpg`}
            onLoad={(e) => {
              if (isYouTubePlaceholderThumb(e.currentTarget)) onUnavailable(video.key);
            }}
            onError={() => onUnavailable(video.key)}
            alt={video.name}
            fill
            className={cn(
              "object-cover transition-[opacity,transform] duration-200 motion-reduce:transition-none",
              isActive ? "opacity-100" : "opacity-75 group-hover:scale-[1.03] group-hover:opacity-100"
            )}
            sizes="(max-width: 1023px) 208px, 320px"
            loading="lazy"
            unoptimized
          />
          {/* Over imagery: white on a dark disc (the over-imagery exception). */}
          <span
            aria-hidden
            className={cn(
              "absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-150",
              isActive ? "bg-black/45 opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            )}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white">
              <Play className="ml-px h-4 w-4 fill-current" />
            </span>
          </span>
          {metadata?.duration && (
            <Badge
              variant="secondary"
              className="absolute bottom-1 right-1 z-20 border-0 bg-black/80 px-1 py-0 font-mono text-[9px] text-white"
            >
              {formatDuration(metadata.duration)}
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="absolute bottom-1 left-1 z-20 border-0 bg-black/70 px-1 py-0 text-[9px] text-white"
          >
            {video.type}
          </Badge>
        </span>

        <span className={THEATER_QUEUE_TEXT}>
          <span
            className={cn(
              THEATER_QUEUE_TITLE,
              isActive ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
            )}
          >
            {metadata?.title || video.name}
          </span>
          <span
            className={cn(
              THEATER_QUEUE_LINE,
              "min-h-4",
              isActive ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {isActive ? (
              <>
                <Play className="h-3 w-3 flex-shrink-0 fill-current" aria-hidden />
                <span className="truncate">{isPlaying ? "Now playing" : "Now showing"}</span>
              </>
            ) : metadata?.viewCount ? (
              <>
                <Eye className="h-3 w-3 flex-shrink-0" aria-hidden />
                <span className="truncate">{formatViewCount(metadata.viewCount)} views</span>
              </>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * The stage still: `maxresdefault` (1280×720) first, because the stage is up
 * to 1120px wide and `hqdefault` is 480×360 (a 4:3 frame with letterbox bars,
 * i.e. 480×270 of picture: shown 2.3× its size). Not every video has a maxres
 * still; YouTube answers a missing one with its 120×90 placeholder (or an
 * error), and then we drop to `hqdefault`. Only a placeholder at that level
 * means the video itself is gone.
 */
export const STAGE_STILLS = ["maxresdefault", "hqdefault"] as const;

/**
 * Click-to-play facade for the main player. The YouTube embed (player_embed
 * base.js + ytembeds, ~2.5MB of decoded JS) is NOT loaded until the viewer
 * asks for it — the section sits far below the fold and most visitors never
 * press play. A thumbnail + play button stands in until then (perf audit Oct
 * 2026: every detail view eagerly loaded the player, TWICE on mobile, back
 * when the desktop and mobile layouts each had their own player slot).
 */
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
        sizes="(max-width: 1023px) 100vw, 1120px"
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

/**
 * The title page's Videos (DESIGN.md -> Title, person and search pages ->
 * Videos), on the shared `TheaterLayout` (the home page's Trailers use the same
 * one): a stage, the chosen video's caption (its name, then type, channel, age,
 * views and likes), and every video as a queue beside the stage.
 */
export function VideoGallery({ videos, mediaId, mediaType, className }: VideoGalleryProps) {
  const { trackTrailerPlay } = useAnalytics();
  const wakeLock = useWakeLock();
  const [currentVideo, setCurrentVideo] = useState<Video | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // ONE layout for every width (the shared theater: responsive classes, no
  // `hidden md:flex` + `md:hidden` twins), so there is exactly one player slot
  // and one thumbnail list. Tailwind `hidden` is `display:none`, which does NOT
  // unload an iframe or stop its audio: the old twin layouts once played two
  // YouTube players at once (double audio, Aug 2026). See .claude/rules/pwa-mobile.md.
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

  // Stats for the active video (fetched after mount, so never in the server HTML).
  const activeStats = activeVideoData?.stats;
  const activeComments = activeVideoData?.comments?.comments || [];
  const facts = [
    activeVideo.type,
    activeStats?.channelTitle,
    activeStats?.publishedAt ? formatRelativeTime(activeStats.publishedAt) : null,
  ].filter(Boolean);

  const heading = (
    <div className="flex items-center justify-between gap-4">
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
  );

  // The iframe mounts only once the viewer presses play (facade until then),
  // in the gallery's single player slot.
  const stage = isPlaying ? (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${activeVideo.key}?rel=0&autoplay=1`}
      loading="lazy"
      title={activeVideo.name}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="absolute inset-0 h-full w-full border-0"
    />
  ) : (
    <PlayerFacade video={activeVideo} onPlay={handlePlayActive} onUnavailable={markUnavailable} />
  );

  // Under the stage on narrower screens, over its lower left from 1280px
  // (theme colours under it, white over it).
  const caption = (
    <div className={cn(THEATER_CAPTION_COPY, "gap-1.5")}>
      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground md:text-base xl:text-lg xl:text-white">
        {activeVideo.name}
      </h3>
      <p className="flex min-h-4 flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground xl:text-white/70">
        <span>{facts.join(" · ")}</span>
        {activeStats && activeStats.viewCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" aria-hidden />
            {formatViewCount(activeStats.viewCount)} views
          </span>
        )}
        {activeStats && activeStats.likeCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
            {formatViewCount(activeStats.likeCount)}
          </span>
        )}
        {activeStats && activeStats.dislikeCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
            {formatViewCount(activeStats.dislikeCount)}
          </span>
        )}
      </p>
      {/* YouTube comments: desktop only, and only on request (they open under the theater). */}
      {activeComments.length > 0 && (
        <div className="hidden md:block">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={showComments}
            className="pointer-events-auto -ml-3 h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground xl:text-white/80 xl:hover:bg-white/10 xl:hover:text-white"
            onClick={() => setShowComments((v) => !v)}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {showComments ? "Hide comments" : "Comments from YouTube"}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <TheaterLayout
      className={cn(PAGE_PADDING_X, className)}
      heading={heading}
      stage={stage}
      stageClassName="bg-black"
      caption={caption}
      // A playing video's own controls need the whole frame.
      hideOverlayCaption={isPlaying}
      phoneOrder="caption-first"
      queueCount={filteredVideos.length}
      queue={
        <ul data-testid="video-thumbnails" aria-label="Videos" className={THEATER_QUEUE_LIST}>
          {filteredVideos.map((video) => (
            <VideoThumbnail
              key={video.id ?? video.key}
              video={video}
              isActive={video.key === activeVideo.key}
              isPlaying={isPlaying}
              onClick={() => handleVideoSelect(video)}
              onUnavailable={markUnavailable}
              metadata={videoMetadata.get(video.key)}
            />
          ))}
        </ul>
      }
      footer={
        showComments && activeComments.length > 0 ? (
          <div className="hidden max-w-3xl md:block">
            <VideoComments comments={activeComments} isLoading={isLoadingActive} />
          </div>
        ) : null
      }
    />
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
