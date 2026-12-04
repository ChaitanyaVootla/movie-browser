"use client";
/* eslint-disable @next/next/no-img-element -- TMDB/CDN art as lazy <img> (image optimization is off globally) */

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { HoverCardWrapper } from "@/components/features/hover-card/hover-card-wrapper";
import { CardPendingOverlay } from "@/components/features/layout/nav-pending";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { CancelledChip } from "@/components/features/media/cancelled";
import { useTitleViewerState } from "@/components/features/media/viewer-state";
import { useMissedImageError } from "@/components/features/media/use-missed-image-error";
import { useAnalytics } from "@/hooks/use-analytics";
import { BLANK_IMG, useArtDeferred } from "@/hooks/use-after-page-load";
import { CARD_ONE_LINER_ON_IMAGE } from "@/lib/design";
import { cn } from "@/lib/utils";
import { artSources, toPreviewItem, type ArtKind, type ArtSource, type TileTitle } from "./art";
import { tmdbImg } from "./shared";

/*
 * The home page's card primitives (DESIGN.md -> Home page -> Cards). Every
 * section builds its cards from these, so the rules hold everywhere:
 *
 * - image-led: the picture is the card; at most one line under a title;
 * - a poster carries its own title, so a `PosterTile` never prints one over the
 *   art (the title is the image's alt text, or a caption UNDER the art);
 * - a backdrop has no title of its own, so a `BackdropTile` puts the logo (or
 *   the title) over a bottom scrim, or a caption under the art;
 * - the viewer's marks sit in ONE place per shape (`ViewerMarks`): the
 *   bottom-left scoop on posters, a chip at the top left on backdrops; badges
 *   (the vote chip, "On Netflix") take the top right;
 * - one link per card; anything else interactive sits above it (`relative z-20`);
 * - every image is lazy (the hero is the LCP), our CDN first where the title is
 *   likely on it (see `art.ts`);
 * - a tile without its own actions opens the hover preview / quick-info drawer
 *   (`HoverCardWrapper`), like every standard card on the site.
 */

/** The width of a backdrop card in the viewer's own rows (Continue watching, Watch again, Up Next). */
export const PERSONAL_TILE = "w-[260px] sm:w-[300px] md:w-[340px] 2xl:w-[400px]";

/**
 * Focus ring drawn inside the art (a scroller's overflow clips an outer ring).
 * Tiles are a NAMED group (`group/tile`): an unnamed `group-hover` also fires
 * when any `.group` ancestor is hovered, so tiles inside a larger card (Tonight's
 * pick) all animated together.
 */
const FOCUS_RING =
  "pointer-events-none absolute inset-0 z-40 rounded-[inherit] ring-inset ring-ring group-focus-visible/tile:ring-2 group-has-[a:focus-visible]/tile:ring-2";

/** A title's art, our CDN first with the TMDB file as the fallback; nothing (the box's `bg-muted`) when all fail. */
export function TitleImage({
  item,
  kind,
  source = "cdn",
  alt = "",
  sources,
  className,
}: {
  item: TileTitle;
  kind: ArtKind;
  source?: ArtSource;
  alt?: string;
  /** Explicit list (e.g. a series backdrop, then an episode still). */
  sources?: string[];
  className?: string;
}) {
  const list = sources ?? artSources(item, kind, source);
  const [index, setIndex] = useState(0);
  const src = list[index] ?? null;
  // Inside a DeferArtUntilLoad (the home page below its hero): a blank stand-in
  // with the same alt until the page has loaded, so the hero image gets the
  // connection to itself. See `use-after-page-load.ts`.
  const deferred = useArtDeferred();
  const shown = deferred ? BLANK_IMG : src;
  const next = () => setIndex((i) => (list[i] === src ? i + 1 : i));
  const ref = useMissedImageError(shown, deferred ? () => {} : next);
  if (!src || !shown) return null;
  return (
    <img
      ref={ref}
      key={shown}
      src={shown}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={deferred ? undefined : next}
      className={cn("absolute inset-0 h-full w-full object-cover", className)}
    />
  );
}

/**
 * A title's logo (TMDB has no CDN copy), or its name as text when there is no
 * logo or the file fails, including a failure before hydration. Never a
 * broken-image icon with alt text over the art.
 */
export function TitleLogo({
  title,
  logoPath,
  size = "w300",
  className,
  textClassName,
}: {
  title: string;
  logoPath: string | null | undefined;
  size?: "w300" | "w500";
  className?: string;
  /** The text fallback's classes (size, colour, clamp). */
  textClassName: string;
}) {
  const src = logoPath ? tmdbImg(logoPath, size) : null;
  const [failed, setFailed] = useState<string | null>(null);
  const deferred = useArtDeferred();
  const shown = deferred && src ? BLANK_IMG : src;
  const ref = useMissedImageError(shown, () => {
    if (!deferred) setFailed(src);
  });
  if (!src || failed === src) return <span className={textClassName}>{title}</span>;
  return (
    <img
      ref={ref}
      key={shown ?? undefined}
      loading="lazy"
      decoding="async"
      draggable={false}
      src={shown ?? undefined}
      alt={title}
      onError={deferred ? undefined : () => setFailed(src)}
      className={cn("object-contain object-left", className)}
    />
  );
}

/** A streaming service's logo (TMDB file); nothing at all when it fails. */
export function ServiceLogo({ name, logoPath, className }: { name: string; logoPath: string | null; className?: string }) {
  const src = logoPath ? tmdbImg(logoPath, "w92") : null;
  const [failed, setFailed] = useState(false);
  const ref = useMissedImageError(src, () => setFailed(true));
  if (!src || failed) return null;
  return (
    <img
      ref={ref}
      loading="lazy"
      decoding="async"
      src={src}
      alt={name}
      title={name}
      onError={() => setFailed(true)}
      className={cn("h-6 w-6 rounded-md", className)}
    />
  );
}

function useTileClick(item: TileTitle, track?: { section: string; position: number }) {
  const { trackAction } = useAnalytics();
  if (!track) return undefined;
  return () =>
    trackAction({
      action: "home_card_click",
      mediaType: item.mediaType === "movie" ? "movie" : "series",
      itemId: item.id,
      itemTitle: item.title,
      metadata: { section: track.section, position: track.position },
    });
}

/**
 * The hover preview around a card. The card's sizing classes go on the OUTER
 * element (this wrapper when there is one), and the card fills it: a wrapper
 * with no height would collapse a card sized by `h-full`.
 */
function Previewable({
  item,
  enabled,
  className,
  children,
}: {
  item: TileTitle;
  enabled: boolean;
  className?: string;
  children: (cardClass: string | undefined) => ReactNode;
}) {
  if (!enabled) return <>{children(className)}</>;
  return (
    <HoverCardWrapper
      item={toPreviewItem(item)}
      className={cn("relative flex-shrink-0 [-webkit-touch-callout:none]", className)}
    >
      {children("h-full w-full")}
    </HoverCardWrapper>
  );
}

export interface PosterTileProps {
  item: TileTitle;
  /** Width classes (the art is 2:3). */
  className?: string;
  /** Above the art, inside the link (the release date on the calendar). */
  above?: ReactNode;
  /** The title as one line under the art. Never over it: the poster shows it. */
  caption?: boolean;
  /** One more line under the caption. */
  sub?: ReactNode;
  /** The link's accessible name when it is not just the title ("Number 1: Dune"). */
  label?: string;
  source?: ArtSource;
  /** Open the hover preview / quick-info drawer (default true). */
  preview?: boolean;
  /**
   * The viewer's scoop ("corner", default) or none. "none" where every card in
   * the row has the same mark, so it says nothing (the Library's Watchlist).
   */
  marks?: "corner" | "none";
  /**
   * Grey the art when watched (default true). Off where the row IS the
   * viewer's history (Recently watched): there grey reads as disabled.
   */
  dim?: boolean;
  track?: { section: string; position: number };
}

/** A poster (2:3): the art, the viewer's scoop bottom left, a caption under it at most. */
export function PosterTile({
  item,
  className,
  above,
  caption = false,
  sub,
  label,
  source = "cdn",
  preview = true,
  marks = "corner",
  dim = true,
  track,
}: PosterTileProps) {
  const onClick = useTileClick(item, track);
  return (
    <Previewable item={item} enabled={preview} className={className}>
      {(cardClass) => (
        <Link
          href={item.href}
          prefetch={false}
          aria-label={label}
          onClick={onClick}
          className={cn("group group/tile relative block flex-shrink-0 outline-none", cardClass)}
        >
          {above}
          <span className="relative block aspect-[2/3] overflow-hidden rounded-lg bg-muted">
            <TitleImage
              item={item}
              kind="poster"
              source={source}
              alt={caption ? "" : item.title}
              className="transition-transform duration-300 group-hover/tile:scale-105"
            />
            <ViewerMarks id={item.id} mediaType={item.mediaType} mark={marks} dim={dim} />
            <CancelledChip seriesId={item.mediaType === "tv" ? item.id : null} />
            <CardPendingOverlay />
            <span aria-hidden className={FOCUS_RING} />
          </span>
          {caption && (
            <span className="mt-2 block truncate text-sm font-medium text-foreground transition-colors group-hover/tile:text-brand">
              {item.title}
            </span>
          )}
          {sub && (
            <span className="block truncate text-xs font-medium text-muted-foreground">{sub}</span>
          )}
        </Link>
      )}
    </Previewable>
  );
}

export interface BackdropTileProps {
  item: TileTitle;
  /** Width (and height) classes of the card. The art is 16:9 unless `artClassName` says otherwise. */
  className?: string;
  artClassName?: string;
  /** `md` up to ~480px wide (TMDB w780), `lg` wider (our CDN backdrop, TMDB w1280). */
  size?: "md" | "lg";
  /**
   * What names the film ON the art: `logo` (its logo, else the title), `title`
   * (text), or `none` when the caption under the art names it.
   */
  heading?: "logo" | "title" | "none";
  /** A line above the heading on the art ("25 years"). */
  kicker?: ReactNode;
  /** Our AI one-liner, on the art under the heading. Large cards only. */
  oneLiner?: string;
  /** Top right of the art: the vote chip, "On Netflix". */
  badge?: ReactNode;
  /** Under the art: the title. */
  caption?: boolean;
  /** One line under the caption. */
  sub?: ReactNode;
  /** Under the art, above the card link (ratings, actions). Keep it `relative z-20`. */
  footer?: ReactNode;
  /** Explicit image list (e.g. a series backdrop, then an episode still). */
  sources?: string[];
  /** The link, when it is not the title's page (a resume link, a watch link). */
  href?: string;
  external?: boolean;
  label?: string;
  marks?: "chip" | "none";
  dim?: boolean;
  preview?: boolean;
  track?: { section: string; position: number };
  onClick?: () => void;
}

/**
 * A backdrop (16:9) with the logo or title over a scrim (or a caption under
 * it), the viewer's chip top left, a badge top right, and one stretched link.
 */
export function BackdropTile({
  item,
  className,
  artClassName,
  size = "md",
  heading = "logo",
  kicker,
  oneLiner,
  badge,
  caption = false,
  sub,
  footer,
  sources,
  href = item.href,
  external = false,
  label,
  marks = "chip",
  dim = true,
  preview = !footer,
  track,
  onClick,
}: BackdropTileProps) {
  const tracked = useTileClick(item, track);
  const click = onClick || tracked ? () => (onClick?.(), tracked?.()) : undefined;
  const onArt = heading !== "none" || kicker != null || oneLiner;
  return (
    <Previewable item={item} enabled={preview} className={className}>
      {(cardClass) => (
        <article className={cn("group group/tile relative flex-shrink-0", cardClass)}>
          <div
            className={cn(
              "relative aspect-video overflow-hidden rounded-xl bg-muted",
              artClassName
            )}
          >
            <TitleImage
              item={item}
              kind={size === "lg" ? "backdrop-lg" : "backdrop"}
              sources={sources}
              className="transition-transform duration-500 group-hover/tile:scale-[1.04]"
            />
            <ViewerMarks id={item.id} mediaType={item.mediaType} mark={marks} dim={dim} />
            <BackdropCancelledChip item={item} underPersonalChip={marks === "chip"} />
            {onArt && (
              <>
                <span
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 space-y-1.5 p-4">
                  {kicker}
                  {heading !== "none" && (
                    <h3 className="min-w-0">
                      {heading === "logo" ? (
                        <TitleLogo
                          title={item.title}
                          logoPath={item.logoPath}
                          size={size === "lg" ? "w500" : "w300"}
                          className="max-h-12 max-w-[60%] md:max-h-14"
                          textClassName="line-clamp-1 text-base font-semibold text-white md:text-lg"
                        />
                      ) : (
                        <span className="line-clamp-1 text-base font-semibold text-white md:text-lg">
                          {item.title}
                        </span>
                      )}
                    </h3>
                  )}
                  {oneLiner && (
                    <p className={cn(CARD_ONE_LINER_ON_IMAGE, "max-w-md")}>{oneLiner}</p>
                  )}
                </div>
              </>
            )}
            {badge && <span className="absolute right-3 top-3 z-10">{badge}</span>}
            <span aria-hidden className={FOCUS_RING} />
          </div>
          {caption && (
            <h3 className="mt-2 truncate text-sm font-medium text-foreground transition-colors group-hover/tile:text-brand">
              {item.title}
            </h3>
          )}
          {sub && <p className="truncate text-xs font-medium text-muted-foreground">{sub}</p>}
          {footer}
          <Link
            href={href}
            prefetch={false}
            aria-label={label ?? item.title}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            onClick={click}
            className="absolute inset-0 z-10 rounded-xl outline-none"
          >
            <span
              className={cn(
                "absolute inset-x-0 top-0 block aspect-video overflow-hidden rounded-xl",
                artClassName
              )}
            >
              {!external && <CardPendingOverlay />}
            </span>
          </Link>
        </article>
      )}
    </Previewable>
  );
}

/**
 * A backdrop tile's Cancelled chip: top-left, or just under the viewer's own
 * chip when the tile shows one there (`ViewerMarks mark="chip"`).
 */
function BackdropCancelledChip({ item, underPersonalChip }: { item: TileTitle; underPersonalChip: boolean }) {
  const viewer = useTitleViewerState(item.id, item.mediaType);
  const shifted = underPersonalChip && viewer.ready && viewer.show;
  return (
    <CancelledChip
      seriesId={item.mediaType === "tv" ? item.id : null}
      className={cn("left-3", shifted ? "top-11" : "top-3")}
    />
  );
}
