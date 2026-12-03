/**
 * Column counts for the title page's insight lists (Standout aspects, Deep dive).
 *
 * DESIGN.md -> Title, person and search pages -> Insight lists. The lists are
 * flex rows that wrap: every item's basis is one column (`--cols`), and the
 * items of a short last row grow to fill it, so a list never leaves an empty
 * slot. The count is chosen from the number of items so the rows come out even:
 * 4 items in a 3-wide space are 2 + 2, not 3 + 1; 2 items are a strip of two.
 *
 * Tailwind only generates classes it finds written out in the source, so every
 * class here is a literal string.
 */

/** As many columns as fit (`max`), spread so the rows hold about the same number. */
export function balancedColumns(count: number, max: number): number {
  if (count <= 1 || max <= 1) return 1;
  const fit = Math.min(max, count);
  return Math.ceil(count / Math.ceil(count / fit));
}

/** The list: a wrapping flex row; `--cols` comes from one of the helpers below. */
export const INSIGHT_LIST = "flex flex-wrap gap-x-10 gap-y-5";

/**
 * One item: one column wide (gap 2.5rem = `gap-x-10`), growing to fill a short
 * last row. The 1px keeps rounding from pushing the last column to a new row.
 */
export const INSIGHT_ITEM =
  "min-w-0 grow basis-[calc((100%_-_(var(--cols)_-_1)_*_2.5rem)_/_var(--cols)_-_1px)]";

const BASE = ["[--cols:1]", "[--cols:1]", "[--cols:2]", "[--cols:3]", "[--cols:4]", "[--cols:5]"];
const MD = ["md:[--cols:1]", "md:[--cols:1]", "md:[--cols:2]", "md:[--cols:3]", "md:[--cols:4]", "md:[--cols:5]"];
const LG = ["lg:[--cols:1]", "lg:[--cols:1]", "lg:[--cols:2]", "lg:[--cols:3]", "lg:[--cols:4]", "lg:[--cols:5]"];
const XXL = ["2xl:[--cols:1]", "2xl:[--cols:1]", "2xl:[--cols:2]", "2xl:[--cols:3]", "2xl:[--cols:4]", "2xl:[--cols:5]"];
const WIDE = [
  "min-[140rem]:[--cols:1]",
  "min-[140rem]:[--cols:1]",
  "min-[140rem]:[--cols:2]",
  "min-[140rem]:[--cols:3]",
  "min-[140rem]:[--cols:4]",
  "min-[140rem]:[--cols:5]",
];

/**
 * A full-width list (Deep dive): one column on a phone, then at most 2 from
 * md, 3 from lg, 4 from 2xl and 5 from 2240px.
 */
export function viewportColumns(count: number): string {
  return [
    BASE[1],
    MD[balancedColumns(count, 2)],
    LG[balancedColumns(count, 3)],
    XXL[balancedColumns(count, 4)],
    WIDE[balancedColumns(count, 5)],
  ].join(" ");
}

const C_LG = ["@lg:[--cols:1]", "@lg:[--cols:1]", "@lg:[--cols:2]", "@lg:[--cols:3]", "@lg:[--cols:4]"];
const C_4XL = ["@4xl:[--cols:1]", "@4xl:[--cols:1]", "@4xl:[--cols:2]", "@4xl:[--cols:3]", "@4xl:[--cols:4]"];
const C_6XL = ["@6xl:[--cols:1]", "@6xl:[--cols:1]", "@6xl:[--cols:2]", "@6xl:[--cols:3]", "@6xl:[--cols:4]"];

/**
 * A list inside a column whose width is not the viewport's (Standout aspects
 * sits in the overview's main or middle column). Its parent carries
 * `@container`: at most 2 columns from 32rem, 3 from 56rem, 4 from 72rem.
 */
export function containerColumns(count: number): string {
  return [
    BASE[1],
    C_LG[balancedColumns(count, 2)],
    C_4XL[balancedColumns(count, 3)],
    C_6XL[balancedColumns(count, 4)],
  ].join(" ");
}
