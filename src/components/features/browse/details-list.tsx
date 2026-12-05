"use client";

import { useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { useQueries } from "@tanstack/react-query";
import { RatingsBar } from "@/components/features/media/ratings-bar";
import { useReleaseInfo } from "@/components/features/media/release-pills";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { ServiceLogo, TitleImage } from "@/components/features/home/rows/cards";
import type { TileTitle } from "@/components/features/home/rows/art";
import { runtimeLabel, yearOf } from "@/components/features/home/rows/shared";
import { useNearViewport } from "@/components/features/home/rows/use-near-viewport";
import { browseExtrasQuery } from "@/lib/browse/extras-query";
import { MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { combineRatings } from "@/lib/ratings";
import { cn, getMediaHref } from "@/lib/utils";
import type { BrowseExtra, BrowseExtras } from "@/server/services/browse-extras";
import type { ExternalRating, MediaItem } from "@/types";

/*
 * The detailed /browse list (DESIGN.md -> Browse page -> Details view): one
 * full-width row per title with enough to decide without opening it. Our
 * one-liner (the overview only when there is none), year / length / genres,
 * every rating we have, where it streams in the viewer's country, and the real
 * title actions.
 *
 * Discover gives the title, art, date, genres and TMDB score. The rest comes
 * from GET /browse/extras, one request per page of 20 (read-only Postgres,
 * edge-cached), so a row renders at once and fills in.
 *
 * Click model as on the home page's large cards: one stretched link (the
 * title); ratings and actions sit above it and do their own thing.
 */

const TitleActions = dynamic(
  () =>
    import("@/components/features/media/title-actions/title-actions").then((m) => m.TitleActions),
  { ssr: false, loading: () => <span className="block h-10" aria-hidden /> }
);

const STRETCHED = "after:absolute after:inset-0 after:content-['']";
const CHUNK = 20;

interface DetailsListProps {
  items: MediaItem[];
  /** Watch region for the services ("IN", "US"…). */
  region: string;
  /** The server's render day, for release wording. */
  ssrDay: string;
  /** Rows whose art loads first (the rest are lazy anyway). */
  className?: string;
}

export function DetailsList({ items, region, ssrDay, className }: DetailsListProps) {
  const extras = useBrowseExtras(items, region);
  return (
    <ul className={cn("grid grid-cols-1 gap-3 md:gap-4 min-[100rem]:grid-cols-2", className)}>
      {items.map((item) => (
        <li key={`${item.media_type}-${item.id}`} className="min-w-0">
          <DetailsRow item={item} extra={extras.get(item.id)} ssrDay={ssrDay} />
        </li>
      ))}
    </ul>
  );
}

/** `undefined` = still loading (or failed); a missing id in a loaded map = nothing known. */
type ExtraState = BrowseExtra | null | undefined;

function useBrowseExtras(items: MediaItem[], region: string): Map<number, ExtraState> {
  const chunks = useMemo(() => {
    const out: { type: "movie" | "tv"; ids: number[] }[] = [];
    for (const type of ["movie", "tv"] as const) {
      const ids = items.filter((i) => i.media_type === type).map((i) => i.id);
      for (let at = 0; at < ids.length; at += CHUNK)
        out.push({ type, ids: ids.slice(at, at + CHUNK) });
    }
    return out;
  }, [items]);

  const results = useQueries({
    queries: chunks.map(({ type, ids }) => {
      const query = browseExtrasQuery(type, region, ids);
      return {
        queryKey: ["browse-extras", query],
        queryFn: async (): Promise<BrowseExtras> => {
          const res = await fetch(`/browse/extras?${query}`);
          if (!res.ok) throw new Error(`browse extras ${res.status}`);
          return (await res.json()) as BrowseExtras;
        },
        staleTime: 10 * 60_000,
        retry: 1,
      };
    }),
  });

  return useMemo(() => {
    const map = new Map<number, ExtraState>();
    chunks.forEach((chunk, i) => {
      const r = results[i];
      for (const id of chunk.ids) {
        if (r?.data) map.set(id, r.data[id] ?? null);
        else if (r?.isError) map.set(id, null);
      }
    });
    return map;
  }, [chunks, results]);
}

function DetailsRow({
  item,
  extra,
  ssrDay,
}: {
  item: MediaItem;
  extra: ExtraState;
  ssrDay: string;
}) {
  const isMovie = item.media_type === "movie";
  const name = "title" in item ? item.title : item.name;
  const date = "release_date" in item ? item.release_date : item.first_air_date;
  const href = getMediaHref(item.id, isMovie, name);
  const tile: TileTitle = {
    id: item.id,
    mediaType: item.media_type,
    title: name,
    href,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    date,
    rating: item.vote_average,
    votes: item.vote_count,
  };
  const loading = extra === undefined;
  const hasWatch = extra ? extra.services.length > 0 || extra.rentOrBuy : undefined;
  const release = useReleaseInfo({
    mediaType: isMovie ? "movie" : "series",
    date,
    ssrDay,
    hasWatchOptions: hasWatch,
  });

  const ratings = useMemo<ExternalRating[]>(() => {
    const tmdb = release.isUnreleased
      ? []
      : combineRatings(
          undefined,
          undefined,
          item.vote_average,
          item.vote_count,
          item.id,
          item.media_type
        ).map((r) => ({ name: r.label, rating: r.score.toString(), link: r.link }));
    return [...tmdb, ...(extra?.ratings ?? [])];
  }, [extra, item, release.isUnreleased]);

  const text = extra?.hook ?? extra?.overview ?? (loading ? null : item.overview || null);

  return (
    <article className="group/tile relative grid grid-cols-[88px_minmax(0,1fr)] gap-4 rounded-xl bg-card p-3 ring-1 ring-border/60 transition-colors hover:ring-brand/40 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring md:grid-cols-[260px_minmax(0,1fr)] md:gap-5 md:p-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="relative aspect-[2/3] self-start overflow-hidden rounded-lg bg-muted md:aspect-video">
        <span className="md:hidden">
          <TitleImage item={tile} kind="poster" />
        </span>
        <span className="hidden md:block">
          <TitleImage item={tile} kind="backdrop" />
        </span>
        <ViewerMarks id={item.id} mediaType={item.media_type} mark="chip" />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <h3 className="text-base font-semibold leading-snug md:text-lg">
          <Link
            href={href}
            prefetch={false}
            className={cn(STRETCHED, "line-clamp-2 outline-none group-hover/tile:text-brand")}
          >
            {name}
          </Link>
        </h3>
        <p className="text-xs text-muted-foreground md:text-sm">{metaLine(item, date, extra)}</p>

        {text ? (
          <p className="line-clamp-3 text-sm text-foreground/80 md:line-clamp-2">{text}</p>
        ) : loading ? (
          <span className="block space-y-1.5 py-0.5" aria-hidden>
            <span className="block h-3.5 w-full rounded bg-muted animate-pulse" />
            <span className="block h-3.5 w-4/5 rounded bg-muted animate-pulse" />
          </span>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          {ratings.length > 0 && (
            <RatingsBar
              ratings={ratings}
              size="sm"
              maxVisible={4}
              className="pointer-events-auto relative z-20"
            />
          )}
          <Availability extra={extra} release={release} />
          <RowActions item={tile} className="w-full md:ml-auto md:w-auto" />
        </div>
      </div>
    </article>
  );
}

function metaLine(item: MediaItem, date: string, extra: ExtraState): string {
  const genres = (item.genre_ids ?? [])
    .map((id) => (item.media_type === "movie" ? MOVIE_GENRES : TV_GENRES)[id])
    .filter(Boolean)
    .slice(0, 3);
  const length =
    item.media_type === "movie"
      ? runtimeLabel(extra?.runtime ?? null)
      : extra?.seasons
        ? `${extra.seasons} ${extra.seasons === 1 ? "season" : "seasons"}`
        : "";
  const status =
    extra?.status === "Ended" ? "ended" : extra?.status === "Canceled" ? "canceled" : "";
  return [yearOf(date ?? ""), length, status, ...genres].filter(Boolean).join(", ");
}

/** Where it streams in the viewer's country, or that it rents, or when it comes out. */
function Availability({
  extra,
  release,
}: {
  extra: ExtraState;
  release: ReturnType<typeof useReleaseInfo>;
}) {
  if (extra && extra.services.length > 0) {
    return (
      <span className="flex items-center gap-1.5">
        {extra.services.map((s) => (
          <ServiceLogo
            key={s.name}
            name={s.name}
            logoPath={s.logo}
            className="ring-1 ring-border"
          />
        ))}
      </span>
    );
  }
  if (extra?.rentOrBuy)
    return <span className="text-xs font-medium text-muted-foreground">Rent or buy</span>;
  const label = release.chip ?? (release.inTheaters ? "In theaters" : null);
  if (!label) return null;
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <CalendarDays className="size-4" aria-hidden />
      {label}
    </span>
  );
}

/** The real action row, mounted only near the screen (it pulls in the rating and diary forms). */
function RowActions({ item, className }: { item: TileTitle; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, wake] = useNearViewport(ref);
  return (
    <div
      ref={ref}
      onPointerEnter={near ? undefined : wake}
      onFocusCapture={near ? undefined : wake}
      className={cn("pointer-events-auto relative z-20 min-h-10", className)}
    >
      {near ? (
        <TitleActions
          variant="compact"
          itemId={item.id}
          mediaType={item.mediaType === "movie" ? "movie" : "series"}
          title={item.title}
          posterPath={item.posterPath}
          href={item.href}
        />
      ) : (
        <span className="block h-10" aria-hidden />
      )}
    </div>
  );
}
