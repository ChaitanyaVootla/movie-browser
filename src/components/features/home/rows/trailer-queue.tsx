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
import {
  THEATER_QUEUE_ACTIVE,
  THEATER_QUEUE_CONTROL,
  THEATER_QUEUE_IDLE,
  THEATER_QUEUE_ITEM,
  THEATER_QUEUE_LINE,
  THEATER_QUEUE_LIST,
  THEATER_QUEUE_TEXT,
  THEATER_QUEUE_THUMB,
  THEATER_QUEUE_TITLE,
} from "@/components/features/media/theater/theater-classes";

/** What the stage is doing, for the selected item's "now playing" line. */
export type StageStatus = "still" | "preview" | "sound";

/**
 * The trailers to choose from (DESIGN.md -> Home page -> Trailers). One list in
 * the DOM at every width, its shape switched by CSS (the shared theater shapes,
 * `media/theater/theater-classes.ts`): cards in a horizontal strip on phones and
 * tablets; from 1024px the "up next" panel beside the stage, rows while it is
 * narrower than 39rem and a grid of cards from there.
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
      className={THEATER_QUEUE_LIST}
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
    <li role="presentation" className={THEATER_QUEUE_ITEM}>
      <button
        type="button"
        role="option"
        aria-selected={active}
        tabIndex={tabbable ? 0 : -1}
        onClick={onSelect}
        onFocus={onFocus}
        className={cn(THEATER_QUEUE_CONTROL, active ? THEATER_QUEUE_ACTIVE : THEATER_QUEUE_IDLE)}
      >
        <span className={THEATER_QUEUE_THUMB}>
          <TitleImage
            item={t}
            kind="backdrop"
            sources={[
              // w780: a card in the wide queue grid is about 320px wide.
              ...(t.backdropPath ? [tmdbImg(t.backdropPath, "w780")] : []),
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

        <span className={THEATER_QUEUE_TEXT}>
          <span
            className={cn(
              THEATER_QUEUE_TITLE,
              active ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
            )}
          >
            {t.title}
          </span>
          <span className={cn(THEATER_QUEUE_LINE, active ? "text-foreground" : "text-muted-foreground")}>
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
