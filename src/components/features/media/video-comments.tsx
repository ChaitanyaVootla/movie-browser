"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown, Heart, ImageIcon, MessageCircle, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/youtube-utils";
import type { YouTubeComment } from "@/types";
import { compactCount } from "./audience-pulse";
import { YouTubeAvatar } from "./youtube-avatar";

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
            {topComment.textOriginal.trim() || "Posted an image"}
          </span>
          {topComment.imagePath && (
            <ImageIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden />
          )}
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

/**
 * The image or GIF attached to a comment. Its size is unknown, so the box has a
 * fixed height (nothing under it moves when it loads). Gone if it fails: the comment
 * may have been deleted on YouTube since.
 */
function CommentImage({ src, author }: { src: string; author: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <span className="relative my-1 block h-40 w-full max-w-72">
      <Image
        src={src}
        alt={`Image posted by ${author}`}
        fill
        sizes="288px"
        className="rounded-lg object-contain object-left"
        onError={() => setFailed(true)}
        unoptimized
      />
    </span>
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
        {/* Plain text, never YouTube's HTML (`textDisplay`). Empty when only an image was posted. */}
        {comment.textOriginal.trim() && (
          <p
            className={cn(
              "whitespace-pre-line text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]",
              long && !expanded && "line-clamp-4"
            )}
          >
            {comment.textOriginal}
          </p>
        )}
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
        {comment.imagePath && <CommentImage src={comment.imagePath} author={comment.author.displayName} />}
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

/**
 * The video's top YouTube comments, opened from `VideoCommentsToggle`: one column
 * that scrolls in its own box, so opening them does not push the page away.
 */
export function VideoComments({ comments, id }: { comments: YouTubeComment[]; id?: string }) {
  return (
    <div
      id={id}
      role="region"
      aria-label="Comments from YouTube"
      // Focusable, so the keyboard can scroll it.
      tabIndex={0}
      className={cn(
        "scrollbar-thin max-h-96 overflow-y-auto rounded-lg bg-muted/50 p-3 outline-none md:p-4",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        "animate-in fade-in duration-200 motion-reduce:animate-none"
      )}
    >
      <ul className="max-w-3xl space-y-5">
        {comments.map((comment) => (
          <CommentItem key={comment.id} comment={comment} />
        ))}
      </ul>
    </div>
  );
}
