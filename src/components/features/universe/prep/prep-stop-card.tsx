"use client";

import { X } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, Ref } from "react";
import { formatRuntime } from "@/lib/universes/format";
import { SeenTag } from "../../spotlight/viewer-state";
import type { BuilderContinuity, BuilderTitle } from "./prep-builder";
import styles from "./prep-lanes.module.css";

/*
 * The card a timeline stop opens: on mouse hover, on keyboard focus, or pinned by
 * a tap. It previews and never selects anything. Poster, name and year, one line
 * of facts, the viewer's own state, and where the title sits on their list.
 */
export function StopCard({
  ref,
  title,
  who,
  continuity,
  listPosition,
  left,
  top,
  pinned,
  onClose,
}: {
  ref: Ref<HTMLDivElement>;
  title: BuilderTitle;
  /** "Chris Hemsworth as Thor" */
  who: string;
  continuity: BuilderContinuity | undefined;
  /** Its number on the viewer's catch-up list, or null when it is not on it. */
  listPosition: number | null;
  /** The stop's position, 0 to 1 of the chart's width and height. */
  left: number;
  top: number;
  pinned: boolean;
  onClose: () => void;
}) {
  const facts = [
    title.isMovie ? (title.runtime ? formatRuntime(title.runtime) : "Film") : "Series",
    who,
  ].join(", ");
  return (
    <div
      ref={ref}
      className={styles.card}
      data-above={top > 0.55}
      data-flip={left > 0.62}
      data-pinned={pinned}
      style={{ "--left": left, "--top": top } as CSSProperties}
      role={pinned ? "dialog" : "tooltip"}
      aria-label={pinned ? `${title.title} (${title.year})` : undefined}
    >
      <span className={styles.cardPoster}>
        {title.posterUrl && (
          // A w185 poster shown at 56px: never larger than its source.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={title.posterUrl} alt="" loading="lazy" decoding="async" />
        )}
      </span>
      <span className="min-w-0 space-y-1">
        <span className="block truncate text-sm font-semibold text-white">
          {title.title} <span className="font-normal text-white/65">({title.year})</span>
        </span>
        <span className="block truncate text-xs font-medium text-white/70">{facts}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium">
          {continuity && (
            <span className={styles.cardChip} style={{ "--c": continuity.color } as CSSProperties}>
              {continuity.short}
            </span>
          )}
          <span className={listPosition ? "text-[var(--pd-green-hi)]" : "text-white/60"}>
            {listPosition ? `#${listPosition} on your list` : "Not on your list"}
          </span>
          <SeenTag href={title.href} />
        </span>
        {pinned && (
          <Link
            href={title.href}
            prefetch={false}
            className="inline-flex min-h-10 items-center text-sm font-semibold text-[var(--pd-green-hi)] underline-offset-4 hover:underline"
          >
            Open {title.isMovie ? "the film" : "the series"}
          </Link>
        )}
      </span>
      {pinned && (
        <button type="button" className={styles.cardClose} aria-label="Close" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
