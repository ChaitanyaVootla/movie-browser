"use client";

import { Bookmark, Eye, Heart } from "lucide-react";
import { useMemo } from "react";
import { PartialStar } from "@/components/features/media/social-signals";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import {
  useTitleViewerState,
  useViewerHistory,
  type TitleViewerState,
} from "@/components/features/media/viewer-state";
import { mediaRefFromHref, tallySeen, seenSentence, type ViewerLibrary } from "@/lib/features/seen";
import { cn } from "@/lib/utils";

/*
 * The viewer's own state on the Spotlight pages (DESIGN.md → Feature pages →
 * The viewer's own state). These pages are ISR-cached for everyone, so nothing
 * here renders until the user store has hydrated from /api/user/library: the
 * server HTML and the first client render are the same viewer-agnostic markup.
 * The glyphs are the poster cards' (`PersonalCornerCluster`, `--sig`), so a
 * watched title reads the same here as in any carousel.
 *
 * Every island takes the title's site path and nothing else, so a list hands
 * over strings it already carries (performance.md 15b).
 */

/** The parts of the library the pages read, or null until the store has hydrated. */
export function useViewerLibrary(): ViewerLibrary | null {
  return useViewerHistory();
}

/** One title's personal state, by its site path (the shared layer, `media/viewer-state.ts`). */
export function useTitlePersonal(href: string): TitleViewerState {
  const ref = useMemo(() => mediaRefFromHref(href), [href]);
  return useTitleViewerState(ref?.id ?? 0, ref?.type ?? "movie");
}

/**
 * Layered over a title's art: the watched grey, the progress hairline of a
 * started series, and on `variant="card"` the bottom-left personal cluster
 * (`ViewerMarks`). Render it directly after the art image, inside a
 * `relative overflow-hidden` box. `thumb` is for posters too small for the
 * cluster (the 44-72px list rows): the row says it in words (`SeenTag`).
 */
export function TitleArtMark({
  href,
  variant = "card",
}: {
  href: string;
  variant?: "card" | "thumb";
}) {
  const ref = mediaRefFromHref(href);
  if (!ref) return null;
  return <ViewerMarks id={ref.id} mediaType={ref.type} mark={variant === "card" ? "corner" : "none"} />;
}

/**
 * The same state as words and glyphs, inline, for places where a corner badge
 * would sit on something (the lead card's rank numeral) or where the poster is
 * a thumbnail: "Seen", "Watching", "On your watchlist", your score and heart.
 */
export function SeenTag({ href, className }: { href: string; className?: string }) {
  const { state, personal, show, progressPct } = useTitlePersonal(href);
  if (!show && progressPct == null) return null;
  const { stars, loved, watchlisted } = personal;
  const label =
    state === "seen"
      ? "Seen"
      : state === "started"
        ? `Watching, ${progressPct ?? 0}%`
        : watchlisted
          ? "On your watchlist"
          : null;
  if (!label && stars == null && !loved) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold text-[var(--sig)]",
        className
      )}
      data-viewer-tag=""
    >
      {state === "seen" && <Eye className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />}
      {state !== "seen" && state !== "started" && watchlisted && (
        <Bookmark className="h-3 w-3 fill-current" strokeWidth={2} aria-hidden="true" />
      )}
      {label}
      {stars != null && (
        <>
          <span className="sr-only">, your rating {Math.round(stars * 2)} out of 10</span>
          <PartialStar value={stars} />
          <span className="tabular-nums" aria-hidden="true">
            {Math.round(stars * 2)}
          </span>
        </>
      )}
      {loved && (
        <>
          <span className="sr-only">, loved</span>
          <Heart className="h-3 w-3 fill-[var(--sig)] text-[var(--sig)]" aria-hidden="true" />
        </>
      )}
    </span>
  );
}

/**
 * "You have seen 3 of 12." over a list of titles, or nothing (before the store
 * hydrates, signed out, or none seen). Pass the list's hrefs.
 */
export function SeenCount({ hrefs, className }: { hrefs: string[]; className?: string }) {
  const library = useViewerLibrary();
  const sentence = useMemo(
    () => (library ? seenSentence(tallySeen(hrefs, library)) : null),
    [library, hrefs]
  );
  if (!sentence) return null;
  return (
    <span className={cn("text-[var(--sig)]", className)} data-viewer-count="">
      {sentence}
    </span>
  );
}
