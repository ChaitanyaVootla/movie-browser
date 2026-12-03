"use client";

import type { ReactNode } from "react";
import { Bookmark, Eye, Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CardProgressBar,
  PartialStar,
  PersonalCornerCluster,
  type PersonalCardState,
} from "./social-signals";
import { useTitleViewerState, type ViewerMediaType } from "./viewer-state";

/*
 * The marks drawn from the viewer-state layer (`viewer-state.ts`) on art that
 * is not a `MovieCard` (those draw the same glyphs through `card-core.tsx`).
 * DESIGN.md -> Social signals.
 *
 * ONE place per card shape, never over text:
 * - `corner`: the poster cards' bottom-left scoop. Posters and small tiles,
 *   whose bottom left holds no text.
 * - `chip`: the same glyphs on the neutral chip recipe at the TOP left, for
 *   backdrops whose bottom left holds the logo or the title.
 * - `none`: only grey and the progress hairline (thumbnails, rows that are
 *   about watched titles anyway, a playing trailer).
 */

/**
 * The large-art form of the personal cluster: the glyphs on the vote chip's
 * neutral recipe, with a word where there is room for one.
 */
export function PersonalChip({ state, className }: { state: PersonalCardState; className?: string }) {
  const { stars, loved, watched, watchlisted } = state;
  let body: ReactNode = null;
  if (stars != null) {
    body = (
      <>
        <span className="sr-only">
          Your rating: {Math.round(stars * 2)} out of 10{loved ? ", loved" : ""}
          {watched ? ", watched" : ""}
        </span>
        <PartialStar value={stars} />
        <span className="tabular-nums" aria-hidden>
          {Math.round(stars * 2)}
        </span>
        {loved && <Heart className="h-3 w-3 fill-[var(--sig)] text-[var(--sig)]" aria-hidden />}
      </>
    );
  } else if (loved) {
    body = (
      <>
        <Heart className="h-3 w-3 fill-[var(--sig)] text-[var(--sig)]" aria-hidden />
        <span>Loved</span>
      </>
    );
  } else if (watched) {
    body = (
      <>
        <Eye className="h-3 w-3" strokeWidth={2.5} aria-hidden />
        <span>Watched</span>
      </>
    );
  } else if (watchlisted) {
    body = (
      <>
        <Bookmark className="h-3 w-3 fill-white/90" strokeWidth={2} aria-hidden />
        <span>On your watchlist</span>
      </>
    );
  }
  if (!body) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white",
        className
      )}
    >
      {body}
    </span>
  );
}

export type ViewerMarkPlacement = "corner" | "chip" | "none";

/**
 * Grey (watched), the cluster or chip, and the progress hairline, for one title.
 * Render it DIRECTLY AFTER the art image(s), inside the art box (which must be
 * `relative overflow-hidden`): the grey is a backdrop filter, so it greys what is
 * painted under it (the picture) and leaves the scrim, logo and text that come
 * after it in colour; the marks layer is `z-20`, above those. Hover lifts the
 * grey, as on the poster cards. Renders nothing until the viewer's state is real.
 */
export function ViewerMarks({
  id,
  mediaType,
  mark = "corner",
  dim = true,
}: {
  id: number;
  mediaType: ViewerMediaType;
  mark?: ViewerMarkPlacement;
  /** Grey the art when watched (default true). */
  dim?: boolean;
}) {
  const v = useTitleViewerState(id, mediaType);
  if (!v.ready) return null;
  const grey = dim && v.watched;
  const raised = v.progressPct != null;
  const marks = v.show && mark !== "none";
  if (!grey && !raised && !marks) return null;
  return (
    <>
      {grey && (
        <span
          aria-hidden
          data-viewer-seen=""
          className="pointer-events-none absolute inset-0 backdrop-brightness-75 backdrop-grayscale transition-opacity duration-300 group-hover:opacity-0"
        />
      )}
      <span className="pointer-events-none absolute inset-0 z-20" data-personal="">
        {marks && mark === "corner" && <PersonalCornerCluster state={v.personal} raised={raised} />}
        {marks && mark === "chip" && <PersonalChip state={v.personal} className="absolute left-3 top-3" />}
        {mark === "none" && v.watched && <span className="sr-only">Watched</span>}
        {v.progressPct != null && <CardProgressBar percent={v.progressPct} />}
      </span>
    </>
  );
}
