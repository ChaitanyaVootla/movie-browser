/**
 * How many columns the wide "up next" grid gets (DESIGN.md -> Home page ->
 * Trailers). Pure, so it is tested without a browser.
 *
 * CSS alone (`repeat(auto-fill, minmax(18rem, 1fr))`) fills the WIDTH but not
 * the height: seven videos in a 1305×630 panel made four columns of two rows
 * and left a hole the size of two cards under them. So pick the most columns
 * (the smallest cards, never under `minTile`) whose rows still reach the
 * panel's foot; when no count reaches it (few videos), the fewest columns
 * allowed (the largest cards, never over `maxTile`).
 *
 * Returns null where the CSS shape applies (the panel is narrower than the
 * grid threshold, 39rem, so the queue is a list of rows).
 */

export interface QueueGridInput {
  /** The list's inner width and height in px. */
  width: number;
  height: number;
  /** How many entries the queue holds. */
  count: number;
}

/** Below this inner width the queue is a list of rows (the `@min-[39rem]/queue` threshold). */
export const GRID_MIN_WIDTH = 624;
/** A card is never narrower than 18rem nor wider than 30rem. */
export const MIN_TILE = 288;
export const MAX_TILE = 480;
/** Column gap, row gap, and a card's height besides its 16:9 thumbnail (padding, two lines). */
const COL_GAP = 4;
const ROW_GAP = 8;
const TILE_PADDING_X = 16;
const TILE_TEXT_HEIGHT = 80;

/** A card's height at a given width. */
export function tileHeight(width: number): number {
  return ((width - TILE_PADDING_X) * 9) / 16 + TILE_TEXT_HEIGHT;
}

export function queueGridColumns({ width, height, count }: QueueGridInput): number | null {
  if (!(width >= GRID_MIN_WIDTH) || !(height > 0) || count < 1) return null;
  const most = Math.max(1, Math.floor((width + COL_GAP) / (MIN_TILE + COL_GAP)));
  const fewest = Math.min(most, Math.max(1, Math.ceil((width + COL_GAP) / (MAX_TILE + COL_GAP))));
  for (let cols = most; cols >= fewest; cols--) {
    const tile = (width - (cols - 1) * COL_GAP) / cols;
    const rows = Math.ceil(count / cols);
    if (rows * tileHeight(tile) + (rows - 1) * ROW_GAP >= height) return cols;
  }
  return fewest;
}
