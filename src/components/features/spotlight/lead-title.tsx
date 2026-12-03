import Image from "next/image";
import Link from "next/link";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import kit from "./kit.module.css";
import { SeenTag, TitleArtMark } from "./viewer-state";

/*
 * The first title of a ranked list, large: its still, its rank, its name, the
 * figure it is ranked by, and our one-line take on it (the AI hook the detail
 * page opens with, see src/server/services/title-hooks.ts). The rest of the
 * list follows as the usual poster grid, numbered from 2.
 *
 * A list of twenty posters says who is first and nothing about why anyone
 * would watch it. One large card per list is where a sentence fits.
 *
 * The whole card is one link. The hook is optional: a title nobody has opened
 * on the site yet has none, and the card is laid out to read complete without
 * it. Nothing is fetched here.
 */

export interface LeadTitleData {
  title: string;
  /** Site-relative path. */
  href: string;
  /** TMDB still (16:9). The poster stands in when there is none. */
  backdropPath: string | null;
  posterPath: string | null;
}

export function LeadTitle({
  title,
  rank = 1,
  caption,
  hook,
  priority = false,
  className,
}: {
  title: LeadTitleData;
  rank?: number;
  /** The figure the list is ranked by, already formatted: "8.4 from 12,345 votes". */
  caption?: string | null;
  /** Our one-liner for the title, or nothing. */
  hook?: string | null;
  priority?: boolean;
  className?: string;
}) {
  const still = tmdbImage(title.backdropPath, "w780");
  const art = still ?? tmdbImage(title.posterPath, "w500");
  return (
    <div className={cn(kit.lead, className)} data-lead-title="">
      <Link
        href={title.href}
        prefetch={false}
        className={cn(
          kit.leadGrid,
          "group rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        )}
      >
        <span className={cn(kit.leadArt, !still && kit.leadArtPoster)}>
          {art && (
            <Image
              src={art}
              alt=""
              fill
              priority={priority}
              sizes="(min-width: 1024px) 28rem, 92vw"
              unoptimized
              className="object-cover"
            />
          )}
          {/* Viewer state, client-side only. "thumb": the rank numeral owns the corner. */}
          <TitleArtMark href={title.href} variant="thumb" />
          <span className={kit.leadShade} />
          <span className={kit.leadRank} aria-hidden="true">
            {rank}
          </span>
        </span>
        <span className="block min-w-0 space-y-2">
          <span className="block text-2xl leading-tight font-semibold tracking-tight text-balance underline-offset-4 group-hover:underline sm:text-3xl line-clamp-3">
            <span className="sr-only">{rank}. </span>
            {title.title}
          </span>
          {caption && (
            <span className="block text-sm font-medium text-muted-foreground tabular-nums">
              {caption}
            </span>
          )}
          <SeenTag href={title.href} className="flex" />
          {hook && (
            <span
              className={cn(
                kit.leadHook,
                "block text-base leading-snug text-foreground/90 md:text-lg line-clamp-4"
              )}
              data-hook=""
            >
              {hook}
            </span>
          )}
        </span>
      </Link>
    </div>
  );
}
