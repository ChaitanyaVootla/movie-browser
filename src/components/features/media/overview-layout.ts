/**
 * Where the parts of a title page's Overview card go at each width (DESIGN.md
 * -> Title, person and search pages -> Overview). The parts stay in ONE source
 * order (what a crawler and a screen reader read): the text, Standout aspects,
 * the facts, the vibe and watch notes, the logos. Only their placement changes.
 *
 *   phone        one column, in source order
 *   md           text; standout; facts | vibe + notes; logos
 *   lg..2xl      text + standout | facts, vibe + notes, logos      (side 24rem)
 *   2xl (1536+)  text | standout over vibe + notes | facts over logos
 *
 * From 2xl the two column wrappers become `display: contents`, so the five
 * parts are placed on one three-column, three-row grid: the middle column
 * holds the AI notes under the standout list, which keeps the facts column as
 * short as the text beside it. Without any AI notes (no standout, vibe or
 * watch notes) the card is two columns at every width: the text (up to 100ch)
 * and the facts, which take the rest of the row from 2240px.
 */

export interface OverviewLayoutInput {
  hasStandout: boolean;
  /** The vibe and/or Best for / Heads up. */
  hasNotes: boolean;
}

export interface OverviewLayout {
  card: string;
  main: string;
  text: string;
  /** The overview paragraph's reading measure. */
  measure: string;
  standout: string;
  side: string;
  facts: string;
  notes: string;
  logos: string;
}

const CARD = "grid gap-x-10 gap-y-6 rounded-xl border border-border bg-card/60 p-4 md:p-6";

export function overviewLayout({ hasStandout, hasNotes }: OverviewLayoutInput): OverviewLayout {
  const mid = hasStandout || hasNotes;

  if (!mid) {
    // Only the text and the facts: the text runs wider (up to 100ch) so it is
    // about as short as the facts beside it, and from 2240px the facts take
    // the rest of the row (more columns, so they get shorter too).
    return {
      card: `${CARD} lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_28rem] 2xl:grid-cols-[minmax(0,1fr)_32rem] min-[140rem]:grid-cols-[minmax(0,100ch)_minmax(0,1fr)]`,
      main: "min-w-0 flex flex-col gap-6",
      text: "min-w-0 space-y-4",
      measure: "max-w-[100ch]",
      standout: "min-w-0",
      side: "min-w-0 flex flex-col gap-6",
      facts: "min-w-0 space-y-4",
      notes: "min-w-0 space-y-6",
      logos: "min-w-0",
    };
  }

  // 2xl: three rows. The middle and right columns each split them 1 + 2 and
  // 2 + 1, so no row is shared by two items of different heights side by side
  // (a shared row left a blank band under the shorter one).
  return {
    card: `${CARD} lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,60ch)_minmax(0,1fr)_24rem] min-[140rem]:grid-cols-[minmax(0,68ch)_minmax(0,1fr)_24rem]`,
    main: "min-w-0 flex flex-col gap-6 2xl:contents",
    text: "min-w-0 space-y-4 2xl:col-start-1 2xl:row-start-1 2xl:row-span-3",
    measure: "max-w-[72ch]",
    standout: hasNotes
      ? "min-w-0 2xl:col-start-2 2xl:row-start-1"
      : "min-w-0 2xl:col-start-2 2xl:row-start-1 2xl:row-span-3",
    side: hasNotes
      ? "min-w-0 grid content-start gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-1 2xl:contents"
      : "min-w-0 grid content-start gap-y-6 2xl:contents",
    facts: "min-w-0 space-y-4 2xl:col-start-3 2xl:row-start-1 2xl:row-span-2",
    notes: hasStandout
      ? "min-w-0 space-y-6 2xl:col-start-2 2xl:row-start-2 2xl:row-span-2"
      : "min-w-0 space-y-6 2xl:col-start-2 2xl:row-start-1 2xl:row-span-3",
    logos: hasNotes
      ? "min-w-0 md:col-span-2 lg:col-span-1 2xl:col-start-3 2xl:row-start-3"
      : "min-w-0 2xl:col-start-3 2xl:row-start-3",
  };
}
