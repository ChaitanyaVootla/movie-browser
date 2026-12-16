"use client";

import { useState } from "react";
import { ChevronDown, Heart, MessageCircle, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/youtube-utils";
import type { YouTubeComment } from "@/types";
import { compactCount } from "./audience-pulse";
import { YouTubeAvatar } from "./youtube-avatar";

/** Comments shown before "Show more". */
const FIRST_COMMENTS = 4;
/** A comment longer than this is cut to four lines until asked for. */
const LONG_COMMENT = 280;

/**
 * The row under the video's stats: the top YouTube comment on one line, which
 * opens and closes the list (`VideoComments`). While the list is open it names
 * it instead, so the top comment is never shown twice.
 */
export function VideoCommentsToggle({
  topComment,
  total,
  open,
  onToggle,
  controls,
}: {
  topComment: YouTubeComment;
  /** YouTube's own comment count (we hold only the top ones), 0 when unknown. */
  total: number;
  open: boolean;
  onToggle: () => void;
  /** id of the list it opens. */
  controls: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      className={cn(
        "flex h-11 w-full min-w-0 items-center gap-2.5 rounded-lg bg-muted/50 px-3 text-left text-sm outline-none",
        "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        "animate-in fade-in duration-300 motion-reduce:animate-none"
      )}
    >
      {open ? (
        <span className="min-w-0 flex-1 truncate font-medium">Comments from YouTube</span>
      ) : (
        <>
          <YouTubeAvatar
            src={topComment.author.profileImageUrl}
            name={topComment.author.displayName}
            className="h-6 w-6 text-xs"
          />
          <span className="min-w-0 flex-1 truncate text-foreground/80">
            <span className="sr-only">Top YouTube comment: </span>
            {topComment.textOriginal}
          </span>
        </>
      )}
      <span className="flex flex-shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
        {total > 0 && (
          <>
            <MessageCircle className="h-3.5 w-3.5" aria-hidden />
            {compactCount(total)}
            <span className="sr-only"> comments</span>
          </>
        )}
        <ChevronDown
          className={cn(
            "h-4 w-4 transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-180"
          )}
          aria-hidden
        />
      </span>
    </button>
  );
}

function CommentItem({ comment }: { comment: YouTubeComment }) {
  const [expanded, setExpanded] = useState(false);
  const long = comment.textOriginal.length > LONG_COMMENT;

  return (
    <li className="flex min-w-0 gap-3">
      <YouTubeAvatar
        src={comment.author.profileImageUrl}
        name={comment.author.displayName}
        className="h-8 w-8 text-xs"
      />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex min-w-0 items-baseline gap-2 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground/80">
            {comment.author.displayName}
          </span>
          <span className="flex-shrink-0">{formatRelativeTime(comment.publishedAt)}</span>
        </p>
        {/* Plain text, never YouTube's HTML (`textDisplay`). */}
        <p
          className={cn(
            "whitespace-pre-line text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]",
            long && !expanded && "line-clamp-4"
          )}
        >
          {comment.textOriginal}
        </p>
        {long && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="min-h-10 text-xs font-medium text-muted-foreground hover:text-foreground md:min-h-6"
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
        <p className="flex items-center gap-3 text-xs font-medium tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ThumbsUp className="h-3 w-3" aria-hidden />
            {compactCount(comment.likeCount)}
            <span className="sr-only"> likes</span>
          </span>
          {comment.replyCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" aria-hidden />
              {compactCount(comment.replyCount)}
              <span className="sr-only"> replies</span>
            </span>
          )}
          {comment.isHearted && (
            <Heart className="h-3 w-3 fill-current" role="img" aria-label="Liked by the channel" />
          )}
        </p>
      </div>
    </li>
  );
}

/** The video's top YouTube comments, opened from `VideoCommentsToggle`. */
export function VideoComments({ comments, id }: { comments: YouTubeComment[]; id?: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? comments : comments.slice(0, FIRST_COMMENTS);

  return (
    <div
      id={id}
      className="space-y-4 animate-in fade-in duration-200 motion-reduce:animate-none"
    >
      <ul
        aria-label="Comments from YouTube"
        className="grid grid-cols-1 items-start gap-x-10 gap-y-5 lg:grid-cols-2"
      >
        {shown.map((comment) => (
          <CommentItem key={comment.id} comment={comment} />
        ))}
      </ul>
      {shown.length < comments.length && (
        <Button variant="secondary" size="sm" className="h-10 md:h-8" onClick={() => setAll(true)}>
          Show {comments.length - shown.length} more
        </Button>
      )}
    </div>
  );
}
