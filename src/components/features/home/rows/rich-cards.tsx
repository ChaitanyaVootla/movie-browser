"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CalendarDays, Ticket } from "lucide-react";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { RatingsBar } from "@/components/features/media/ratings-bar";
import { useReleaseInfo } from "@/components/features/media/release-pills";
import { cn } from "@/lib/utils";
import type { HomeFeature, HomeService } from "./types";
import { runtimeLabel, tmdbImg, yearOf } from "./shared";
import { usePickRow } from "./use-viewer-row";
import { CARD_ONE_LINER_ON_IMAGE } from "@/lib/design";
import { BackdropTile, ServiceLogo, TitleImage, TitleLogo } from "./cards";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { STREAMING_HIDE_BELOW, STREAMING_SHOW, STREAMING_TOP_UP_BELOW } from "./limits";
import { useNearViewport } from "./use-near-viewport";

/*
 * The large cards of the home page (DESIGN.md -> Home page): a title with
 * enough on it to decide without opening its page. Our one-liner (never the
 * overview), the top cast, where it plays, and the real title actions.
 *
 * Click model, the same on every card:
 * - the whole card opens the title (one stretched link, so no nested links);
 * - cast names and the action row sit above that link and do their own thing;
 * - nothing depends on hover: on a phone everything is visible or one tap away.
 */

/**
 * The real action row (Watched, Watchlist, Rate, Log). Lazy: it pulls in the
 * rating and diary forms, which the home page must not ship up front.
 */
const TitleActions = dynamic(
  () =>
    import("@/components/features/media/title-actions/title-actions").then((m) => m.TitleActions),
  { ssr: false, loading: () => <span className="block h-10" aria-hidden /> }
);

/**
 * Its chunk is fetched only when the row comes near the screen (one shared
 * observer) or on pointer or keyboard intent, not for every card at hydration.
 * The box keeps its 40px (the compact row's height) either way, so nothing moves when it arrives.
 */
export function Actions({ item, className }: { item: HomeFeature; className?: string }) {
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
          mediaType="movie"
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

export function metaLine(item: HomeFeature): string {
  return [yearOf(item.date), runtimeLabel(item.runtime), item.genres[0]].filter(Boolean).join(", ");
}

/** Year and runtime only, for a line that shares its row with the actions. */
export function shortMeta(item: HomeFeature): string {
  return [yearOf(item.date), runtimeLabel(item.runtime)].filter(Boolean).join(", ");
}

function ServiceIcons({ services }: { services: HomeService[] }) {
  return (
    <span className="flex gap-1">
      {services.map((sv) => (
        <ServiceLogo key={sv.id} name={sv.name} logoPath={sv.logoPath} className="ring-1 ring-white/15" />
      ))}
    </span>
  );
}

/**
 * "Can I watch this now, and where?" in one line: the services that carry it,
 * or the stores that rent it, or (from `getReleaseInfo`, never worded here)
 * when it comes out or that it is in theaters. Nothing when we do not know.
 */
export function Availability({
  item,
  ssrDay,
  onImage = false,
}: {
  item: HomeFeature;
  ssrDay: string;
  onImage?: boolean;
}) {
  const info = useReleaseInfo({
    mediaType: "movie",
    date: item.date,
    ssrDay,
    hasWatchOptions: item.streaming.length + item.rentOrBuy.length > 0,
  });
  const text = cn("text-xs font-medium", onImage ? "text-white/80" : "text-muted-foreground");

  if (item.streaming.length > 0) return <ServiceIcons services={item.streaming} />;
  if (item.rentOrBuy.length > 0) {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <ServiceIcons services={item.rentOrBuy} />
        <span className={cn(text, "truncate")}>Rent or buy</span>
      </span>
    );
  }
  const label = info.chip ?? (info.inTheaters ? "In theaters" : null);
  if (!label) return null;
  const Icon = info.chip ? CalendarDays : Ticket;
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", text)}>
      <Icon className="h-4 w-4 flex-shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** The real ratings (TMDB, IMDb, Rotten Tomatoes…), above the card-wide link. */
export function Ratings({
  item,
  className,
  max = 4,
}: {
  item: HomeFeature;
  className?: string;
  /** How many sources at most (TMDB, IMDb, Rotten Tomatoes…). */
  max?: number;
}) {
  return (
    <RatingsBar
      ratings={item.ratings}
      size="sm"
      maxVisible={max}
      className={cn("pointer-events-auto relative z-20", className)}
    />
  );
}

/** Up to three cast faces and their names on one line. */
export function CastLine({ item, onImage = false }: { item: HomeFeature; onImage?: boolean }) {
  const cast = item.cast.slice(0, 3);
  if (cast.length === 0) return null;
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-xs font-medium",
        onImage ? "text-white/70" : "text-muted-foreground"
      )}
    >
      <span className="flex flex-shrink-0 -space-x-2">
        {cast.map((c) => (
          <img decoding="async"
            key={c.id}
            src={tmdbImg(c.profilePath, "w92")}
            alt=""
            loading="lazy"
            className={cn(
              "h-8 w-8 rounded-full bg-muted object-cover object-[50%_20%] ring-2",
              onImage ? "ring-black/60" : "ring-card"
            )}
          />
        ))}
      </span>
      <span className="line-clamp-1">{cast.map((c) => c.name).join(", ")}</span>
    </p>
  );
}

/** The card-wide link. Everything interactive besides it needs `relative z-10`. */
export const STRETCHED = "after:absolute after:inset-0 after:content-['']";

interface RowProps {
  title: string;
  items: HomeFeature[];
  /** The server's render day, for release wording (see `useToday`). */
  ssrDay: string;
  pad?: string;
}

/* ───────────────────── Streaming now: large backdrops ───────────────────── */

/**
 * One of OUR PICKS (DESIGN.md -> Home page): the film as a large backdrop
 * (its logo and our one-liner over the scrim, the viewer's chip top left),
 * and under the picture, not in a box, the ratings with where it plays, then
 * the action row. After the store hydrates a viewer's watched or disliked films
 * drop out in one pass, topped up when that leaves too few (`usePickRow`); the
 * section goes when even that leaves too few.
 */
export function LandscapeDetails({ title, items, ssrDay, pad = "" }: RowProps) {
  const { visible, state, rowProps } = usePickRow(items, {
    show: STREAMING_SHOW,
    topUpBelow: STREAMING_TOP_UP_BELOW,
    hideBelow: STREAMING_HIDE_BELOW,
  });
  if (!visible || visible.length === 0) return <div data-pick-state={state} hidden />;
  return (
    <div {...rowProps} data-pick-state={state}>
      <MediaScroller title={title} contentPadding={pad}>
        {visible.map((item, i) => (
          <BackdropTile
            key={item.id}
            item={item}
            size="lg"
            oneLiner={item.oneLiner}
            className="w-[300px] md:w-[400px]"
            track={{ section: "streaming_now", position: i }}
            footer={
              <div className="relative z-20 mt-3 flex flex-col gap-2">
                <div className="flex h-6 items-center justify-between gap-3">
                  <Ratings item={item} max={3} className="min-w-0 overflow-hidden" />
                  <span className="flex-shrink-0">
                    <Availability item={item} ssrDay={ssrDay} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Actions item={item} className="flex-shrink-0" />
                  <p className="min-w-0 truncate text-right text-xs font-medium text-muted-foreground">
                    {shortMeta(item)}
                  </p>
                </div>
              </div>
            }
          />
        ))}
      </MediaScroller>
    </div>
  );
}

/* ───────────────────── A row that opens in place ───────────────────── */

/**
 * Posters at their true 2:3 that widen into a 16:9 detail card.
 * - Mouse: rest on a poster for a quarter of a second; a click opens the title.
 * - Phone: the first tap opens the card, the second opens the title.
 * - Keyboard: focus opens it.
 * One card is always open, so the row keeps its length and nothing jumps
 * under the pointer.
 */
export function ExpandingRow({ title, items, ssrDay, pad = "" }: RowProps) {
  const [open, setOpen] = useState(items[0]?.id ?? 0);
  const timer = useRef<number | null>(null);
  const clear = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  };
  if (items.length === 0) return null;

  return (
    <MediaScroller title={title} contentPadding={pad} gap="gap-3 md:gap-4">
      {items.map((item) => {
        const isOpen = item.id === open;
        return (
          <article
            key={item.id}
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse" || isOpen) return;
              clear();
              timer.current = window.setTimeout(() => setOpen(item.id), 260);
            }}
            onPointerLeave={clear}
            className={cn(
              "group relative h-[225px] flex-shrink-0 overflow-hidden rounded-xl bg-muted transition-[width] duration-300 ease-out motion-reduce:transition-none md:h-[300px]",
              isOpen ? "w-[300px] md:w-[534px]" : "w-[150px] md:w-[200px]"
            )}
          >
            {/* Closed: the poster (it carries the title). Open: the backdrop, with the logo beside. */}
            <TitleImage item={item} kind="backdrop-lg" />
            <TitleImage
              item={item}
              kind="poster"
              className={cn("transition-opacity duration-300", isOpen ? "opacity-0" : "opacity-100")}
            />
            <ViewerMarks id={item.id} mediaType="movie" mark={isOpen ? "chip" : "corner"} />
            <div
              className={cn(
                "absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-transparent transition-opacity duration-300",
                isOpen ? "opacity-100" : "opacity-0"
              )}
            />

            <Link
              href={item.href}
              prefetch={false}
              aria-label={item.title}
              className="absolute inset-0"
              onFocus={() => setOpen(item.id)}
              onClick={(e) => {
                if (!isOpen && window.matchMedia("(hover: none)").matches) {
                  e.preventDefault();
                  setOpen(item.id);
                }
              }}
            />

            <div
              className={cn(
                "pointer-events-none absolute inset-y-0 left-0 flex w-[300px] flex-col justify-end gap-2 p-4 transition-opacity duration-300 md:w-[420px] md:p-5",
                isOpen ? "opacity-100 delay-150" : "opacity-0"
              )}
              aria-hidden={!isOpen}
            >
              <TitleLogo
                title={item.title}
                logoPath={item.logoPath}
                className="max-h-12 max-w-[70%] md:max-h-16"
                textClassName="line-clamp-1 text-lg font-semibold text-white md:text-2xl md:font-bold"
              />
              <p className={CARD_ONE_LINER_ON_IMAGE}>{item.oneLiner}</p>
              <div className="flex items-center gap-3">
                <p className="min-w-0 truncate text-xs font-medium text-white/70">{metaLine(item)}</p>
                <Availability item={item} ssrDay={ssrDay} onImage />
              </div>
              {isOpen && (
                <div className="flex flex-wrap items-center gap-3 max-md:hidden">
                  <Ratings item={item} />
                  <Actions item={item} />
                </div>
              )}
            </div>
          </article>
        );
      })}
    </MediaScroller>
  );
}

