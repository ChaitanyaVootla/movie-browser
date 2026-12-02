import type { CSSProperties } from "react";
import { Intro } from "@/components/features/spotlight/intro";
import { LeadTitle } from "@/components/features/spotlight/lead-title";
import { hookFor, type TitleHooks } from "@/lib/features/title-hooks";
import { cn } from "@/lib/utils";
import type { BoxOfficeData, BoxOfficeRow } from "@/server/services/year-metrics";
import { Expandable } from "./expandable";
import { GROSS_HOOK_ROWS } from "./lens-hooks";
import { isYearOver, type LensDepth } from "./lenses";
import { GrossList } from "./poster-tile";
import { HitsAndMisses } from "./year-extras";
import extra from "./year-extras.module.css";
import { compactMoney, formatMultiple, percent } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/box-office. The top 25 by reported gross, then what they
 * add up to. The #1 film is a lead card (`LeadTitle`, with our one-liner) and
 * the bar list starts at 2. On the hub (`depth="hub"`) it is the lead and the
 * ranked list alone: 10 list rows shown, the rest behind "Show all"
 * (expandable.tsx).
 */

/** List rows (after the lead card) shown in the hub section before "Show all". */
export const HUB_ROWS = 10;

function budgetLine(row: BoxOfficeRow): string {
  if (row.budget === null || row.multiple === null) return "Budget not reported";
  return `${compactMoney.format(row.budget)} budget, ${formatMultiple(row.multiple)} return`;
}

/** The lead card's caption: "$2.5B worldwide gross, $200M budget, 3.1x return". */
function leadCaption(row: BoxOfficeRow): string {
  const gross = `${compactMoney.format(row.revenue)} worldwide gross`;
  if (row.budget === null || row.multiple === null) return `${gross}, budget not reported`;
  return `${gross}, ${budgetLine(row)}`;
}

export function BoxOfficeLens({
  year,
  data,
  hooks,
  depth = "full",
}: {
  year: number;
  data: BoxOfficeData;
  /** One-liners for the first rows (lens-hooks.ts `boxOfficeHookTitles`). */
  hooks: TitleHooks;
  depth?: LensDepth;
}) {
  const hub = depth === "hub";
  const over = isYearOver(year);
  const { rows } = data;
  const [lead, ...rest] = rows;
  if (!lead) {
    return (
      <p className="text-sm text-muted-foreground">
        {over
          ? `No worldwide grosses for ${year} are reported on TMDB.`
          : `No worldwide grosses for ${year} have been reported to TMDB yet.`}
      </p>
    );
  }
  const max = Math.max(1, ...rows.map((row) => row.revenue));
  const withBudget = rows.filter((row) => row.budget !== null).length;

  const list = (
    <GrossList
      rows={rest.map((row, index) => ({
        id: row.id,
        title: row.title,
        href: row.href,
        posterPath: row.posterPath,
        note: budgetLine(row),
        gross: compactMoney.format(row.revenue),
        share: row.revenue / max,
        // Rank index + 2: the lead is rank 1 and takes the first hook.
        hook: index + 1 < GROSS_HOOK_ROWS ? hookFor(hooks, row) : null,
      }))}
      start={2}
      // On the hub, rows past the cut wait behind "Show all".
      headCount={hub ? HUB_ROWS : undefined}
    />
  );

  return (
    <>
      <section aria-labelledby="gross-heading" className="space-y-5">
        <Intro
          id="gross-heading"
          level={hub ? "h3" : "h2"}
          heading={
            hub
              ? "The worldwide box office, film by film"
              : `The top ${rows.length} at the worldwide box office`
          }
        >
          Worldwide gross as reported to TMDB by its contributors. {withBudget} of the {rows.length}{" "}
          also list a production budget, shown with the return (gross divided by budget).{" "}
          {over
            ? "Marketing is not counted."
            : "Marketing is not counted, and films still in cinemas will climb."}{" "}
          A film is missing if nobody has entered its gross on TMDB.
          {data.excluded > 0 &&
            ` ${data.excluded === 1 ? "One record is" : `${data.excluded} records are`} left out, because Box Office Mojo reports a gross ten times smaller or larger than TMDB does.`}
        </Intro>
        <div className="space-y-8">
          <LeadTitle title={lead} caption={leadCaption(lead)} hook={hookFor(hooks, lead)} />
          {rest.length > 0 &&
            (hub && rest.length > HUB_ROWS ? (
              <Expandable id="gross-list" more={`Show all ${rows.length} films`} less="Show fewer">
                {list}
              </Expandable>
            ) : (
              list
            ))}
        </div>
      </section>

      {!hub && <BoxOfficeShare data={data} />}

      {!hub && <HitsAndMisses returns={data.returns} yearOver={over} />}
    </>
  );
}

/** What the listed films grossed together, and how much of it the top five took. */
function BoxOfficeShare({ data }: { data: BoxOfficeData }) {
  const { rows } = data;
  const topFiveGross = rows.slice(0, 5).reduce((sum, row) => sum + row.revenue, 0);
  const rest = data.total - topFiveGross;
  return (
    <section aria-labelledby="share-heading" className="space-y-5">
      <Intro id="share-heading" heading="How much the top five took">
        The combined gross of the {rows.length} films above, and how much of it went to the five
        with the highest gross. All figures are as reported to TMDB, so treat a single film&apos;s
        number as a report, not an audit.
      </Intro>
      <dl className="grid max-w-3xl grid-cols-2 gap-x-8 gap-y-4">
        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">Top {rows.length} combined</dt>
          <dd className={cn(styles.total, "text-5xl leading-none tabular-nums sm:text-6xl")}>
            {compactMoney.format(data.total)}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">Taken by the top 5</dt>
          <dd className={cn(styles.rank, "text-5xl leading-none tabular-nums sm:text-6xl")}>
            {percent(topFiveGross, data.total)}%
          </dd>
        </div>
      </dl>
      <div
        className={cn(extra.split, "max-w-3xl")}
        role="img"
        aria-label={`The top 5 grossed ${compactMoney.format(topFiveGross)} and the other ${Math.max(0, rows.length - 5)} grossed ${compactMoney.format(rest)}`}
      >
        <span
          className={cn(extra.splitPart, extra.seriesA)}
          style={{ "--part": topFiveGross } as CSSProperties}
        />
        {rest > 0 && (
          <span
            className={cn(extra.splitPart, extra.seriesB)}
            style={{ "--part": rest } as CSSProperties}
          />
        )}
      </div>
      <ul className="grid max-w-3xl gap-x-10 gap-y-2 text-sm sm:grid-cols-2">
        <li className="flex items-center gap-2">
          <span className={cn(extra.swatch, extra.seriesA)} aria-hidden="true" />
          <span className="font-semibold">Top 5</span>
          <span className="ml-auto text-muted-foreground tabular-nums">
            {compactMoney.format(topFiveGross)}
          </span>
        </li>
        {rest > 0 && (
          <li className="flex items-center gap-2">
            <span className={cn(extra.swatch, extra.seriesB)} aria-hidden="true" />
            <span className="font-semibold">Ranks 6 to {rows.length}</span>
            <span className="ml-auto text-muted-foreground tabular-nums">
              {compactMoney.format(rest)}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}
