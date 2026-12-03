"use client";

import Image from "next/image";
import NextLink from "next/link";
import { Bar } from "@/components/features/spotlight/bar";
import { SeenTag, TitleArtMark } from "@/components/features/spotlight/viewer-state";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { focusRing, textLink } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: the repeated leaves of the year in review: a poster tile (and the
 * list of them), a box office row, a row of title links.
 *
 * Client components on purpose, although none has state. Each one's output is
 * mostly a `next/link` around a `next/image`, both client components already,
 * so as server components they bought nothing and cost a lot: every tile
 * shipped its whole element tree plus two client references in the RSC
 * payload, and the hub has a few hundred of them (most collapsed behind "Show
 * all"). As client leaves each list ships one reference and a small array of
 * plain fields; the server-rendered HTML is the same, and so is hydration.
 *
 * Keep the props that small: pass the few fields a leaf draws, never a whole
 * title record (performance.md 15b). Formatting (money, dates) happens on the
 * server and arrives as strings.
 *
 * `rest`/`headCount` mark items `data-rest`: hidden until the Expandable
 * around the list opens (expandable.tsx).
 */

export interface PosterTileTitle {
  title: string;
  /** Site-relative path. */
  href: string;
  posterPath: string | null;
}

export function PosterTile({
  title,
  caption,
  rank,
}: {
  title: PosterTileTitle;
  caption?: string | null;
  rank?: number;
}) {
  const poster = tmdbImage(title.posterPath, "w342");
  return (
    <NextLink
      href={title.href}
      prefetch={false}
      className={cn(focusRing, "group relative block space-y-2")}
    >
      {rank !== undefined && (
        <span
          className={cn(styles.rank, styles.rankBadge, "text-4xl sm:text-5xl")}
          aria-hidden="true"
        >
          {rank}
        </span>
      )}
      <span className="relative block aspect-[2/3] overflow-hidden rounded-lg bg-muted">
        {poster && (
          <Image
            src={poster}
            alt=""
            fill
            sizes="(min-width: 1024px) 15vw, (min-width: 640px) 30vw, 45vw"
            unoptimized
            className="object-cover"
          />
        )}
        <TitleArtMark href={title.href} />
      </span>
      <span className="block text-sm font-semibold leading-snug underline-offset-4 group-hover:underline line-clamp-2">
        {title.title}
      </span>
      {caption && (
        <span className="block text-xs font-medium text-muted-foreground tabular-nums">
          {caption}
        </span>
      )}
    </NextLink>
  );
}

export interface PosterItem extends PosterTileTitle {
  caption: string | null;
}

/** The list behind `PosterGrid` (lens-parts.tsx), which works out the captions. */
export function PosterList({
  items,
  ranked = false,
  start = 1,
  headCount,
  className,
}: {
  items: PosterItem[];
  ranked?: boolean;
  /** Rank of the first tile: 2 when the list's first title is a lead card above it. */
  start?: number;
  headCount?: number;
  className?: string;
}) {
  const List = ranked ? "ol" : "ul";
  return (
    <List
      start={ranked && start !== 1 ? start : undefined}
      className={cn(
        // About 11rem a poster on a desktop (7 at 1440, 8 from 1536): a wide screen
        // shows more titles, never bigger ones (they were 288px wide at 1920).
        "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8",
        className
      )}
    >
      {items.map((item, index) => (
        <li
          key={item.href}
          className="min-w-0"
          data-rest={headCount !== undefined && index >= headCount ? "" : undefined}
        >
          <PosterTile
            title={item}
            caption={item.caption}
            rank={ranked ? index + start : undefined}
          />
        </li>
      ))}
    </List>
  );
}

export interface GrossRowData {
  id: number;
  title: string;
  href: string;
  posterPath: string | null;
  /** "$200M budget, 3.1x return", or that no budget is reported. */
  note: string;
  /** Worldwide gross, formatted. */
  gross: string;
  /** Gross as a share of the biggest film's, 0 to 1: the bar. */
  share: number;
  /** Our one-liner for the film, on the rows that show one (the first few). */
  hook?: string | null;
}

/**
 * The ranked box office list: rank, poster, title, budget line, gross and a bar.
 * `start` is the rank of the first row: 2 when the #1 film is a lead card above
 * the list. The bars stay a share of #1 (the caller works out `share`).
 */
export function GrossList({
  rows,
  start = 1,
  headCount,
}: {
  rows: GrossRowData[];
  start?: number;
  headCount?: number;
}) {
  return (
    <ol start={start !== 1 ? start : undefined} className="max-w-4xl space-y-4">
      {rows.map((row, index) => {
        const poster = tmdbImage(row.posterPath, "w154");
        return (
          <li
            key={row.id}
            className={styles.grossRow}
            data-rest={headCount !== undefined && index >= headCount ? "" : undefined}
          >
            <span
              className={cn(styles.rank, "text-3xl tabular-nums md:text-4xl")}
              aria-hidden="true"
            >
              {index + start}
            </span>
            <span className="relative block aspect-[2/3] overflow-hidden rounded-md bg-muted">
              {poster && (
                <Image src={poster} alt="" fill sizes="64px" unoptimized className="object-cover" />
              )}
              <TitleArtMark href={row.href} variant="thumb" />
            </span>
            <span className="block min-w-0">
              <NextLink
                href={row.href}
                prefetch={false}
                className={cn(
                  focusRing,
                  "-my-1.5 block truncate py-2.5 text-sm font-semibold underline-offset-4 hover:underline md:text-base"
                )}
              >
                {row.title}
              </NextLink>
              <span className="block truncate text-xs text-muted-foreground tabular-nums">
                {row.note}
              </span>
              <SeenTag href={row.href} />
            </span>
            <span className={cn(styles.total, "text-2xl tabular-nums md:text-3xl")}>
              {row.gross}
            </span>
            <Bar share={row.share} className="col-span-2 col-start-3" />
            {row.hook && (
              <span
                className="col-span-2 col-start-3 block max-w-prose text-sm leading-snug text-foreground/80 line-clamp-2"
                data-hook=""
              >
                {row.hook}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A wrapping row of links to titles (the example films under a genre bar). */
export function TitleLinks({
  titles,
  rest = false,
}: {
  titles: { id: number; title: string; href: string }[];
  rest?: boolean;
}) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 text-xs text-muted-foreground"
      data-rest={rest ? "" : undefined}
    >
      {titles.map((title) => (
        <li key={title.id} className="min-w-0 max-w-full">
          <NextLink href={title.href} prefetch={false} className={cn(textLink, "max-w-full")}>
            <span className="truncate">{title.title}</span>
          </NextLink>
        </li>
      ))}
    </ul>
  );
}
