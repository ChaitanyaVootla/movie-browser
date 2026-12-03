"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { queueGridColumns } from "./theater-columns";
import {
  THEATER_CAPTION,
  THEATER_GRID,
  THEATER_GRID_BASE,
  THEATER_QUEUE_CELL,
  THEATER_STAGE,
} from "./theater-classes";

/**
 * The theater: a 16:9 stage, a caption about what is on it, and a queue to
 * choose from (shapes and widths in `theater-classes.ts`). Used by the home
 * page's Trailers (`TrailerTheater`) and the title page's Videos
 * (`VideoGallery`); each supplies its own stage layers, caption and list.
 *
 * Each part is rendered ONCE at every width (the caption moves from under the
 * stage to over it with CSS grid placement), so a stateful child (the action
 * row, a player) is never duplicated across breakpoints (pwa-mobile.md).
 */
export function TheaterLayout({
  heading,
  stage,
  stageRef,
  stageClassName,
  caption,
  captionKey,
  captionClassName,
  hideOverlayCaption = false,
  queue,
  queueCount,
  phoneOrder = "queue-first",
  footer,
  className,
}: {
  /** How many entries the queue holds (sizes the wide grid's columns). */
  queueCount: number;
  /** The heading row (a `SectionHeading`, with filters on its right if any). */
  heading: ReactNode;
  /** The stage's layers: stills, player, marks, buttons (all absolutely placed). */
  stage: ReactNode;
  stageRef?: Ref<HTMLDivElement>;
  stageClassName?: string;
  /** What is on the stage: under it on narrow screens, over it from 1280px. */
  caption: ReactNode;
  /** Re-keys the caption (e.g. so it fades up with a new title). */
  captionKey?: string;
  captionClassName?: string;
  /** Hide the caption where it would cover the stage (a player with its own controls). */
  hideOverlayCaption?: boolean;
  /** The list of entries (a `ul` with `THEATER_QUEUE_LIST`). */
  queue: ReactNode;
  /** Below 1024px: the queue strip right under the stage (home), or the caption first. */
  phoneOrder?: keyof typeof THEATER_GRID;
  /** Full width under the theater (e.g. comments opened on request). */
  footer?: ReactNode;
  className?: string;
}) {
  const queueRef = useRef<HTMLDivElement>(null);
  const queueStyle = useQueueGridColumns(queueRef, queueCount);
  return (
    <section className={cn("space-y-4", className)} data-theater="">
      {heading}
      <div className={cn(THEATER_GRID_BASE, THEATER_GRID[phoneOrder])}>
        <div ref={stageRef} className={cn(THEATER_STAGE, stageClassName)} data-theater-stage="">
          {stage}
        </div>
        <div
          key={captionKey}
          className={cn(THEATER_CAPTION, hideOverlayCaption && "xl:hidden", captionClassName)}
          data-theater-caption=""
        >
          {caption}
        </div>
        <div
          ref={queueRef}
          className={THEATER_QUEUE_CELL}
          style={queueStyle}
          data-theater-queue=""
        >
          {queue}
        </div>
      </div>
      {footer}
    </section>
  );
}

/** The list's padding inside the panel (`lg:p-1.5` on both sides). */
const LIST_PADDING = 12;

/**
 * Measures the queue panel and, where it holds the wide grid, sets
 * `--theater-cols` (read by `THEATER_QUEUE_LIST`) to the count that fills its
 * height (`queueGridColumns`). Nothing until mount, so the server HTML and the
 * first client render agree; the CSS `auto-fill` columns stand until then.
 */
function useQueueGridColumns(
  ref: RefObject<HTMLDivElement | null>,
  count: number
): CSSProperties | undefined {
  const [cols, setCols] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const wide = window.matchMedia("(min-width: 64rem)");
    const measure = () => {
      const next = wide.matches
        ? queueGridColumns({
            width: el.clientWidth - LIST_PADDING,
            height: el.clientHeight - LIST_PADDING,
            count,
          })
        : null;
      setCols((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, count]);

  return cols == null
    ? undefined
    : ({ "--theater-cols": `repeat(${cols},minmax(0,1fr))` } as CSSProperties);
}
