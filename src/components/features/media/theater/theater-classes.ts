/**
 * The trailer / video theater's shapes (DESIGN.md -> Home page -> Trailers, and
 * Title pages -> Videos). ONE set of classes for the home page's Trailers and
 * the title page's Videos, so the two cannot drift apart again.
 *
 * Widths (the section pads itself with `PAGE_PADDING_X`):
 * - below 1024px: stacked. The stage, then the queue as a horizontal strip of
 *   cards, and the caption (home) or the caption then the strip (title pages).
 * - from 1024px: the stage (1120×630 at most) and beside it the queue, a boxed
 *   column at least 20rem wide that takes the rest of the row and is exactly the
 *   stage column's height (it scrolls inside). 1024 to 1279px: the caption sits
 *   under the stage. From 1280px the home page lays the caption over the stage's
 *   lower left on a scrim, cinema style (`overlay`); the title page keeps it
 *   under the stage at every width (`under`), so it stays while a video plays.
 * - The queue column is a size container (`@container/queue`): narrower than
 *   39rem it lists rows (thumbnail beside two lines), from 39rem a grid of
 *   cards (thumbnail over two lines), as many 18rem columns as fit. So a 2560px
 *   screen shows four columns of pictures beside the stage instead of an empty
 *   band.
 *
 * Tailwind v4 writes the arbitrary `min-[100rem]:` breakpoint BEFORE `lg:` (see
 * home-page.md), so wide breakpoints here are theme ones (`xl:`) or stacked on
 * `lg:`.
 */

/**
 * Where the caption goes. `overlay` (home): under the queue strip on phones, under
 * the stage from 1024px, over it from 1280px. `under` (title pages): right under
 * the stage at every width, with an optional `footer` row under that.
 */
export const THEATER_GRID = {
  overlay: [
    "[grid-template-areas:'stage'_'queue'_'caption']",
    "lg:[grid-template-areas:'stage_queue'_'caption_queue']",
    // From 1280px the caption is over the stage, so the queue spans the stage only.
    "xl:[grid-template-areas:'stage_queue']",
  ].join(" "),
  under:
    "[grid-template-areas:'stage'_'caption'_'queue'] lg:[grid-template-areas:'stage_queue'_'caption_queue']",
  "under-footer":
    "[grid-template-areas:'stage'_'caption'_'footer'_'queue'] lg:[grid-template-areas:'stage_queue'_'caption_queue'_'footer_footer']",
} as const;

export const THEATER_GRID_BASE = [
  "grid grid-cols-[minmax(0,1fr)] gap-4",
  // From 1024px: the stage takes up to 1120px, the queue the rest (20rem at least).
  "lg:grid-cols-[minmax(0,1120px)_minmax(20rem,1fr)] lg:gap-x-6",
].join(" ");

/** The 16:9 frame. Everything inside it is absolutely placed. */
export const THEATER_STAGE =
  "relative aspect-video min-w-0 self-start overflow-hidden rounded-xl bg-muted [grid-area:stage] scroll-mb-20 scroll-mt-4 md:scroll-mb-4 md:scroll-mt-20";

/** The `under` caption: the stage column's width, a size container for its own layout. */
export const THEATER_CAPTION_UNDER =
  "@container/caption flex min-w-0 flex-col gap-3 [grid-area:caption]";

/**
 * The `overlay` caption: under the stage (phones, tablets, 1024 to 1279px), over its
 * lower left on a scrim from 1280px. Its text uses theme colours, switched to
 * white with `xl:` classes; anything clickable inside needs `pointer-events-auto`
 * (the overlay lets clicks through to the stage).
 */
export const THEATER_CAPTION = [
  "flex min-w-0 flex-col gap-3 [grid-area:caption]",
  "xl:pointer-events-none xl:relative xl:z-30 xl:self-end xl:[grid-area:stage]",
  "xl:rounded-b-xl xl:bg-gradient-to-t xl:from-black/90 xl:via-black/55 xl:to-transparent xl:px-6 xl:pb-5 xl:pt-28",
].join(" ");

/** The caption's text column: a reading width, never the stage's whole width. */
export const THEATER_CAPTION_COPY = "flex min-w-0 max-w-[40rem] flex-col gap-3";

/** The queue's cell: the size container; from 1024px a boxed "up next" panel. */
export const THEATER_QUEUE_CELL =
  "@container/queue relative min-w-0 [grid-area:queue] lg:overflow-hidden lg:rounded-xl lg:border lg:bg-card";

/** The queue list: a strip below 1024px; from 1024px a column or a grid, scrolling inside. */
export const THEATER_QUEUE_LIST = [
  // Strip: the items' own padding is pulled back so the thumbnails line up with the stage.
  "-mx-2 flex snap-x snap-mandatory scroll-px-2 gap-1 overflow-x-auto py-0.5 scrollbar-hide",
  // Column: fills the cell (the stage column's height), scrolls inside.
  "lg:absolute lg:inset-0 lg:mx-0 lg:grid lg:grid-cols-1 lg:content-start lg:gap-1 lg:overflow-x-hidden lg:overflow-y-auto lg:p-1.5",
  "lg:snap-y lg:snap-proximity lg:scroll-py-1.5",
  // Wide column: a grid of cards.
  // `--theater-cols` (set by TheaterLayout after mount) picks the count that fills the panel's height.
  "lg:@min-[39rem]/queue:grid-cols-[var(--theater-cols,repeat(auto-fill,minmax(18rem,1fr)))] lg:@min-[39rem]/queue:gap-x-1 lg:@min-[39rem]/queue:gap-y-2",
].join(" ");

/** One queue entry (the `li`). */
export const THEATER_QUEUE_ITEM = "relative w-44 flex-shrink-0 snap-start md:w-52 lg:w-full";

/** The entry's control: a card, a row in the narrow column, a card again in the wide one. */
export const THEATER_QUEUE_CONTROL = [
  "group flex w-full flex-col gap-2 rounded-lg p-2 text-left outline-none",
  "lg:flex-row lg:items-center lg:gap-3",
  "lg:@min-[39rem]/queue:flex-col lg:@min-[39rem]/queue:items-stretch lg:@min-[39rem]/queue:gap-2",
  "transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
  "focus-visible:ring-2 focus-visible:ring-ring",
].join(" ");

/** The chosen entry vs the others (hover only brightens). */
export const THEATER_QUEUE_ACTIVE = "bg-muted";
export const THEATER_QUEUE_IDLE = "hover:bg-muted/60";

/** The entry's 16:9 thumbnail. */
export const THEATER_QUEUE_THUMB = [
  "relative block aspect-video w-full flex-shrink-0 overflow-hidden rounded-md bg-muted",
  "lg:w-32 lg:@min-[24rem]/queue:w-40 lg:@min-[39rem]/queue:w-full",
].join(" ");

/** The entry's two lines. */
export const THEATER_QUEUE_TEXT = "block min-w-0 flex-1 px-0.5 lg:px-0 lg:@min-[39rem]/queue:px-0.5";

/** Its title: one line in the strip, two in the column and the grid. */
export const THEATER_QUEUE_TITLE = "line-clamp-1 text-sm font-medium leading-snug lg:line-clamp-2";

/** Its second line. */
export const THEATER_QUEUE_LINE = "mt-1 flex min-w-0 items-center gap-1 text-xs font-medium";
