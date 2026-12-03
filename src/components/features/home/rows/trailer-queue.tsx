"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { Play, Volume2 } from "lucide-react";
import { useReleaseInfo } from "@/components/features/media/release-pills";
import { cn } from "@/lib/utils";
import type { HomeTrailer } from "./types";
import { tmdbImg, yearOf } from "./shared";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { TitleImage } from "./cards";
import { isNewTrailer, queueMoveForKey, trailerLabel, type QueueMove } from "./trailer-state";
import { useToday } from "@/hooks/use-today";

/** What the stage is doing, for the selected item's "now playing" line. */
export type StageStatus = "still" | "preview" | "sound";

/**
 * The trailers to choose from (DESIGN.md -> Home page -> Trailers). One list in
 * the DOM at every width, its shape switched by CSS: cards in a horizontal strip
 * on phones and tablets, rows (thumbnail and two lines) in a strip from 1024px,
 * and a vertical "up next" column from 1600px.
 *
 * A listbox with a roving tab stop: arrow keys / Home / End move focus, Enter or
 * Space (the button's own click) selects. Hover only brightens: it never selects.
 */
export function TrailerQueue({
  trailers,
  selected,
  focused,
  status,
  ssrDay,
  onSelect,
  onFocusIndex,
  onMove,
}: {
  trailers: HomeTrailer[];
  selected: number;
  focused: number;
  status: StageStatus;
  ssrDay: string;
  onSelect: (index: number) => void;
  onFocusIndex: (index: number) => void;
  onMove: (to: QueueMove) => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  /** Move DOM focus only after a key moved the tab stop (never on a click or on load). */
  const keyMoved = useRef(false);

  const lastSelected = useRef(selected);

  useEffect(() => {
    if (!keyMoved.current) return;
    keyMoved.current = false;
    const list = listRef.current;
    const item = list?.querySelectorAll<HTMLButtonElement>("[role=option]")[focused];
    if (!list || !item) return;
    item.focus({ preventScroll: true });
    revealInList(list, item);
  }, [focused]);

  // A chosen item that sits half outside the strip (or column) slides fully into it.
  useEffect(() => {
    if (lastSelected.current === selected) return;
    lastSelected.current = selected;
    const list = listRef.current;
    const item = list?.querySelectorAll<HTMLButtonElement>("[role=option]")[selected];
    if (list && item) revealInList(list, item);
  }, [selected]);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const to = queueMoveForKey(e.key);
    if (!to) return;
    e.preventDefault();
    keyMoved.current = true;
    onMove(to);
  };

  return (
    <ul
      ref={listRef}
      role="listbox"
      aria-label="Trailers"
      onKeyDown={onKeyDown}
      className={cn(
        // Strip: the items' own padding is pulled back so the thumbnails line up with the stage.
        "-mx-2 flex snap-x snap-mandatory scroll-px-2 gap-1 overflow-x-auto px-0 py-0.5 scrollbar-hide",
        // Column: fills the row's height (the stage's), scrolls inside.
        "min-[100rem]:absolute min-[100rem]:inset-0 min-[100rem]:mx-0 min-[100rem]:snap-y min-[100rem]:snap-proximity min-[100rem]:p-1.5 min-[100rem]:scroll-py-1.5",
        "min-[100rem]:flex-col min-[100rem]:overflow-y-auto min-[100rem]:overflow-x-hidden"
      )}
    >
      {trailers.map((t, i) => (
        <QueueItem
          key={t.youtubeKey}
          trailer={t}
          active={i === selected}
          tabbable={i === focused}
          status={status}
          ssrDay={ssrDay}
          onSelect={() => onSelect(i)}
          onFocus={() => onFocusIndex(i)}
        />
      ))}
    </ul>
  );
}

/**
 * Scroll the list (only the list, never the page) so the item is fully inside
 * it. Not `scrollIntoView`, which would also move the page under the viewer.
 */
function revealInList(list: HTMLElement, item: HTMLElement) {
  const l = list.getBoundingClientRect();
  const r = item.getBoundingClientRect();
  const margin = 8;
  let left = 0;
  let top = 0;
  if (list.scrollWidth > list.clientWidth) {
    if (r.left < l.left) left = r.left - l.left - margin;
    else if (r.right > l.right) left = r.right - l.right + margin;
  }
  if (list.scrollHeight > list.clientHeight) {
    if (r.top < l.top) top = r.top - l.top - margin;
    else if (r.bottom > l.bottom) top = r.bottom - l.bottom + margin;
  }
  if (left === 0 && top === 0) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  list.scrollBy({ left, top, behavior: reduce ? "auto" : "smooth" });
}

function QueueItem({
  trailer: t,
  active,
  tabbable,
  status,
  ssrDay,
  onSelect,
  onFocus,
}: {
  trailer: HomeTrailer;
  active: boolean;
  tabbable: boolean;
  status: StageStatus;
  ssrDay: string;
  onSelect: () => void;
  onFocus: () => void;
}) {
  const info = useReleaseInfo({
    mediaType: "movie",
    date: t.date,
    ssrDay,
    hasWatchOptions: t.streaming.length + t.rentOrBuy.length > 0,
  });
  const when = info.chip ?? yearOf(t.date);
  const today = useToday(ssrDay);
  const fresh = isNewTrailer(t.publishedAt, today);
  const nowLine = status === "sound" ? "Playing with sound" : status === "preview" ? "Now playing" : "Now showing";
  const NowIcon = status === "sound" ? Volume2 : Play;

  return (
    <li role="presentation" className="relative w-44 flex-shrink-0 snap-start md:w-52 lg:w-72 min-[100rem]:w-full">
      <button
        type="button"
        role="option"
        aria-selected={active}
        tabIndex={tabbable ? 0 : -1}
        onClick={onSelect}
        onFocus={onFocus}
        className={cn(
          "group flex w-full flex-col gap-2 rounded-lg p-2 text-left outline-none",
          "lg:flex-row lg:items-center lg:gap-3",
          "transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
          "focus-visible:ring-2 focus-visible:ring-ring",
          active ? "bg-muted" : "hover:bg-muted/60"
        )}
      >
        <span className="relative block aspect-video w-full flex-shrink-0 overflow-hidden rounded-md bg-muted lg:w-32 min-[100rem]:w-36">
          <TitleImage
            item={t}
            kind="backdrop"
            sources={[
              ...(t.backdropPath ? [tmdbImg(t.backdropPath, "w300")] : []),
              `https://i.ytimg.com/vi/${t.youtubeKey}/mqdefault.jpg`,
            ]}
            className={cn(
              "transition-[opacity,transform] duration-200 motion-reduce:transition-none",
              active ? "opacity-100" : "opacity-75 group-hover:scale-[1.03] group-hover:opacity-100"
            )}
          />
          <ViewerMarks id={t.id} mediaType="movie" />
          {/* Over imagery: white on a dark disc (the over-imagery exception). */}
          <span
            aria-hidden
            className={cn(
              "absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-150",
              active ? "bg-black/45 opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            )}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white">
              <NowIconOrPlay active={active} Icon={NowIcon} />
            </span>
          </span>
        </span>

        <span className="block min-w-0 flex-1 px-0.5 lg:px-0">
          <span
            className={cn(
              "line-clamp-1 text-sm font-medium leading-snug lg:line-clamp-2",
              active ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
            )}
          >
            {t.title}
          </span>
          <span
            className={cn(
              "mt-1 flex min-w-0 items-center gap-1 text-xs font-medium",
              active ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {active ? (
              <>
                <NowIcon className={cn("h-3 w-3 flex-shrink-0", NowIcon === Play && "fill-current")} aria-hidden />
                <span className="truncate">{nowLine}</span>
              </>
            ) : (
              <>
                {fresh && <span className="flex-shrink-0 font-semibold text-brand">New</span>}
                <span className="truncate">
                  {[trailerLabel(t.trailerTitle, t.title, t.trailerType), when].filter(Boolean).join(" · ")}
                </span>
              </>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

function NowIconOrPlay({ active, Icon }: { active: boolean; Icon: typeof Play }) {
  const Glyph = active ? Icon : Play;
  // Play is filled and nudged right to look centred; the speaker's sound waves are strokes.
  return <Glyph className={cn("h-4 w-4", Glyph === Play && "ml-px fill-current")} aria-hidden />;
}
