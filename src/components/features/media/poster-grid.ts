/**
 * THE wrapping title grids (DESIGN.md -> Title, person and search pages ->
 * Grids): /browse and the topic pages, search, and the library tabs. One
 * string per card shape, so every grid steps the same way.
 *
 * The steps run past 1536px: without them a 2560px screen got 8 posters of
 * ~300px (444px-tall rows, past the 342px source of a CDN poster) and 5 wide
 * cards of ~480px. Wide steps are rem breakpoints (`min-[112.5rem]` = 1800px,
 * `min-[140rem]` = 2240px): Tailwind v4 orders px arbitrary breakpoints before
 * `lg:`, so a `min-[1800px]:` would lose to the theme steps (home-page.md).
 */
export const POSTER_GRID =
  "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 min-[112.5rem]:grid-cols-9 min-[140rem]:grid-cols-10 gap-2.5 md:gap-3";

/** 16:9 cards (the "wide" display preference). */
export const WIDE_GRID =
  "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[112.5rem]:grid-cols-6 min-[140rem]:grid-cols-7 gap-4";
