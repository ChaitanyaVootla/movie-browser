"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * A channel's or commenter's round picture, decorative (the name is beside it).
 * Google's avatar host rate-limits bursts (429); the inline <head> script then retries
 * through `/yt-avatar` (`lib/tmdb-img`). Only when that fails too does this see the
 * error and leave the name's initial.
 */
export function YouTubeAvatar({
  src,
  name,
  className,
}: {
  src?: string;
  name?: string;
  /** The size (`h-10 w-10`) and the initial's text size. */
  className: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-semibold text-muted-foreground",
        className
      )}
    >
      {name?.replace(/^@/, "").trim().charAt(0).toUpperCase()}
      {src && src !== failedSrc && (
        <Image
          key={src}
          src={src}
          onError={() => setFailedSrc(src)}
          alt=""
          fill
          className="object-cover"
          sizes="40px"
          unoptimized
        />
      )}
    </span>
  );
}
