import { formatRelativeTime } from "@/lib/youtube-utils";
import type { Video, YouTubeComment, YouTubeVideoStats } from "@/types";
import { AudiencePulseBar } from "./audience-pulse-bar";
import { audiencePulse, compactCount } from "./audience-pulse";
import { VideoCommentsToggle } from "./video-comments";
import { YouTubeAvatar } from "./youtube-avatar";

/**
 * Under the stage, playing or not (DESIGN.md -> Title pages -> Videos): who
 * posted the video and what it is on the left, how people took it on the right
 * (below, when the column is narrow), then its top comment.
 *
 * The numbers are fetched after mount, per video. Until `settled`, each part
 * holds its place, so neither the first answer nor a switch moves the page.
 */
export function VideoCaption({
  video,
  stats,
  comments,
  settled,
  commentsOpen,
  onToggleComments,
  commentsId,
}: {
  video: Video;
  stats: YouTubeVideoStats | null;
  comments: YouTubeComment[];
  /** The fetch for this video finished (with or without data). */
  settled: boolean;
  commentsOpen: boolean;
  onToggleComments: () => void;
  commentsId: string;
}) {
  const facts = [
    video.type,
    stats?.channelTitle,
    stats?.publishedAt ? formatRelativeTime(stats.publishedAt) : null,
  ].filter(Boolean);

  return (
    <>
      <div className="flex flex-col gap-3 @min-[40rem]/caption:flex-row @min-[40rem]/caption:items-start @min-[40rem]/caption:justify-between @min-[40rem]/caption:gap-8">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {(!settled || stats?.channelTitle) && (
            <YouTubeAvatar
              src={stats?.channelThumbnail}
              name={stats?.channelTitle}
              className="h-10 w-10 text-sm"
            />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="line-clamp-2 text-base font-semibold leading-snug text-foreground md:text-lg md:leading-snug">
              {video.name}
            </h3>
            <p className="min-h-4 text-xs font-medium text-muted-foreground">{facts.join(" · ")}</p>
          </div>
        </div>
        <AudiencePulseBar
          pulse={audiencePulse(stats)}
          views={stats && stats.viewCount > 0 ? compactCount(stats.viewCount) : null}
          reserve={!settled}
          className="flex-shrink-0 @min-[40rem]/caption:w-72"
        />
      </div>
      {comments.length > 0 ? (
        <VideoCommentsToggle
          topComment={comments[0]}
          total={stats?.commentCount ?? 0}
          open={commentsOpen}
          onToggle={onToggleComments}
          controls={commentsId}
        />
      ) : (
        !settled && <div aria-hidden className="h-11 rounded-lg bg-muted/50" />
      )}
    </>
  );
}
