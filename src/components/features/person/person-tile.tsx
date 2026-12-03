"use client";
/* eslint-disable @next/next/no-img-element -- TMDB portraits as lazy <img> (image optimization is off globally) */

import { useState } from "react";
import Link from "next/link";
import { CardPendingOverlay } from "@/components/features/layout/nav-pending";
import { useMissedImageError } from "@/components/features/media/use-missed-image-error";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { cn } from "@/lib/utils";

/*
 * THE person card (DESIGN.md -> Title, person and search pages -> People): a
 * round portrait, the name (two lines at most) and one quiet line (a character,
 * a job, what they are known for). Used by the home "People in the news" row,
 * the search results and a title page's cast. One link; no hover preview (that
 * is for titles).
 *
 * The portrait is TMDB only (people have no CDN copy), `w185` (the tile is at
 * most 128px, so 2x on a retina screen still fits), lazy, framed on the face
 * (`object-[50%_18%]`). A missing or failed portrait shows the initials on
 * `bg-muted`, never a broken-image icon, including a failure before hydration.
 */

/** The tile's width in a scroller (104px phones, 128px from md). A grid passes `w-full`. */
export const PERSON_TILE_WIDTH = "w-[104px] md:w-[128px]";

export interface PersonTileProps {
  name: string;
  /** The person page. Without one (a name we could not match) the tile is not a link. */
  href?: string | null;
  profilePath: string | null | undefined;
  /** One line under the name: the character, the job, a title they are known for. */
  sub?: string | null;
  /** Width classes (default `PERSON_TILE_WIDTH`). */
  className?: string;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function PersonTile({ name, href, profilePath, sub, className = PERSON_TILE_WIDTH }: PersonTileProps) {
  const src = profilePath ? `${TMDB_IMAGE_BASE}/w185${profilePath}` : null;
  const [failed, setFailed] = useState<string | null>(null);
  const ref = useMissedImageError(src, () => setFailed(src));
  const showImage = src != null && failed !== src;

  const body = (
    <>
      <span className="relative mx-auto block aspect-square w-full overflow-hidden rounded-full bg-muted ring-1 ring-border transition-shadow group-hover:ring-2 group-hover:ring-foreground/60 group-focus-visible:ring-2 group-focus-visible:ring-ring">
        {showImage ? (
          <img
            ref={ref}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailed(src)}
            className="h-full w-full object-cover object-[50%_18%] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-full w-full items-center justify-center text-lg font-semibold text-muted-foreground"
          >
            {initials(name)}
          </span>
        )}
        {href && <CardPendingOverlay className="rounded-full" />}
      </span>
      <span className="mt-3 line-clamp-2 text-sm font-medium leading-5 text-foreground transition-colors group-hover:text-brand">
        {name}
      </span>
      {sub && (
        <span className="block truncate text-xs font-medium text-muted-foreground">{sub}</span>
      )}
    </>
  );
  const outer = cn("group relative block flex-shrink-0 text-center outline-none", className);
  if (!href) return <div className={outer}>{body}</div>;
  return (
    <Link href={href} prefetch={false} className={outer}>
      {body}
    </Link>
  );
}
