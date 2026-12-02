import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bar } from "@/components/features/spotlight/bar";
import { FigureLine } from "@/components/features/spotlight/figure-line";
import { Intro } from "@/components/features/spotlight/intro";
import { LeadTitle } from "@/components/features/spotlight/lead-title";
import {
  COUNTRY_FILM_SENTENCE,
  COUNTRY_LIMIT_SENTENCE,
  FILM_SENTENCE,
  SERIES_PHRASE,
  SERIES_SENTENCE,
} from "@/components/features/year-review/definitions";
import { CalendarStrip } from "@/components/features/year-review/lens-calendar";
import { GROSS_HOOK_ROWS } from "@/components/features/year-review/lens-hooks";
import { JsonLd, RankedTitles } from "@/components/features/year-review/lens-parts";
import { hubPath, isYearOver, yearSpan } from "@/components/features/year-review/lenses";
import { GrossList } from "@/components/features/year-review/poster-tile";
import {
  compactMoney,
  focusRing,
  formatDay,
  number,
  percent,
  premiereCaption,
  textLink,
} from "@/components/features/year-review/year-format";
import { YearNumerals } from "@/components/features/year-review/year-numerals";
import { yearDisplay } from "@/components/features/year-review/year-shell";
import styles from "@/components/features/year-review/year.module.css";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { SPOTLIGHT_PATH } from "@/lib/features/paths";
import {
  SCOPE_CROSS_LINK_MIN_FILMS,
  hasYearReview,
  scopeFilmsPhrase,
  scopeHeading,
  scopePath,
  type Scope,
} from "@/lib/features/scopes";
import { hookFor, type TitleHooks } from "@/lib/features/title-hooks";
import { flagUrl } from "@/lib/flags";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { cn } from "@/lib/utils";
import type { ScopeCrossRow, ScopeYearData } from "@/server/services/scope-year";
import { SCOPE_SCORE_FLOOR_MIN } from "@/server/services/scope-year";
import type { YearTitle } from "@/server/services/year-metrics";

/*
 * A country in a year, or a language in a year: ONE page for both scopes, in
 * the year review's dress (always dark, its palette, its numerals, its lists
 * and its film strip). `/country/india/2026`, `/language/telugu/2019`.
 *
 * Every number says what it counts. The months are exact (one TMDB call each).
 * The genre mix is counted over the films those calls and the ranked lists
 * returned, and the page says how many that is, or "all" when it is every film
 * the scope has. The page is 26 TMDB calls at most
 * (src/server/services/scope-year.ts).
 *
 * No link here may lead to a 404: the year switcher shows a year only when it
 * has a page, a cross-cut row links only from `SCOPE_CROSS_LINK_MIN_FILMS`
 * films, and the "another country / language" lists hold only scopes that
 * exist (src/lib/features/scopes.ts has the three rules, tested).
 *
 * No client code of its own and no viewer data: the routes are ISR.
 */

/** Scopes offered in the "another country / language" lists (`jumpScopes`). */
export interface ScopeJump {
  countries: readonly Scope[];
  languages: readonly Scope[];
  /**
   * True when the lists are every scope with a page this year (the snapshot
   * covers the review years). False for any other year: then they are the
   * short fixed lists of larger industries and languages, and the page says so.
   */
  complete: boolean;
}

function scoreCaption(title: YearTitle): string | null {
  const votes = `${number.format(title.votes)} ${title.votes === 1 ? "vote" : "votes"}`;
  return title.score !== null ? `${title.score.toFixed(1)} from ${votes}` : votes;
}

function Flag({ scope }: { scope: Scope }) {
  const flag = scope.type === "country" ? flagUrl(scope.code) : null;
  if (!flag) return null;
  return (
    <Image
      src={flag}
      alt=""
      width={64}
      height={48}
      unoptimized
      className="h-9 w-12 flex-none rounded-sm object-cover md:h-12 md:w-16"
    />
  );
}

/**
 * Previous and next year for the same scope, and the way up to the year's
 * review. A year is offered only when the scope has a page for it
 * (`neighbours`, from the service): a neighbour with too few films is left out.
 */
function YearSwitcher({
  scope,
  year,
  neighbours,
  label,
}: {
  scope: Scope;
  year: number;
  neighbours: ScopeYearData["neighbours"];
  label: string;
}) {
  const { earlier, later } = neighbours;
  if (earlier === null && later === null && !hasYearReview(year)) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {earlier !== null && (
        <Link
          href={scopePath(scope, earlier)}
          // Another year is a cold render of its own: only on a click.
          prefetch={false}
          className={cn(styles.pill, focusRing, "rounded-full tabular-nums")}
        >
          <span aria-hidden="true" className="mr-1.5">
            &larr;
          </span>
          {earlier}
          <span className="sr-only">: {scopeHeading(scope, earlier)}</span>
        </Link>
      )}
      {later !== null && (
        <Link
          href={scopePath(scope, later)}
          prefetch={false}
          className={cn(styles.pill, focusRing, "rounded-full tabular-nums")}
        >
          {later}
          <span className="sr-only">: {scopeHeading(scope, later)}</span>
          <span aria-hidden="true" className="ml-1.5">
            &rarr;
          </span>
        </Link>
      )}
      {hasYearReview(year) && (
        <Link
          href={hubPath(year)}
          prefetch={false}
          className={cn(styles.pill, focusRing, "rounded-full")}
        >
          {year} in film and TV
        </Link>
      )}
    </nav>
  );
}

function CrossCut({ data }: { data: ScopeYearData }) {
  const { scope, year, cross } = data;
  if (cross.length === 0) return null;
  const max = Math.max(1, ...cross.map((row) => row.filmCount));
  const country = scope.type === "country";
  return (
    <section aria-labelledby="cross-heading" className="space-y-5">
      <Intro
        id="cross-heading"
        heading={
          country
            ? `The languages of ${scope.adjective} film in ${year}`
            : `Where ${scopeFilmsPhrase(scope)} came from in ${year}`
        }
      >
        {country
          ? `How many of the films counted above are in each language: the original language TMDB lists, one per film. These are the five languages most common among the country's most voted films, so a language with only a few films can be missing. A language with ${SCOPE_CROSS_LINK_MIN_FILMS} films or more opens its own page for ${year}. That page counts films in the language from every country, and only those with a TMDB vote, so its number can be lower.`
          : `How many of the films counted above list each country as an origin, for the countries where most ${scope.name} films are made. A co-production counts for every country that made it. A country with ${SCOPE_CROSS_LINK_MIN_FILMS} films or more opens its own page for ${year}, which counts that country's cinema releases instead.`}
      </Intro>
      <ol className="grid max-w-5xl gap-x-12 gap-y-4 md:grid-cols-2">
        {cross.map((row) => (
          <CrossRow key={row.code} row={row} max={max} scope={scope} year={year} />
        ))}
      </ol>
    </section>
  );
}

function CrossRow({
  row,
  max,
  scope,
  year,
}: {
  row: ScopeCrossRow;
  max: number;
  scope: Scope;
  year: number;
}) {
  const flag = scope.type === "language" ? flagUrl(row.code) : null;
  const name = (
    <span className="flex min-w-0 items-center gap-2">
      {flag && (
        <Image
          src={flag}
          alt=""
          width={28}
          height={21}
          unoptimized
          className="h-[21px] w-7 flex-none rounded-sm object-cover"
        />
      )}
      <span className="truncate">{row.name}</span>
    </span>
  );
  return (
    <li className="min-w-0 space-y-1.5">
      <p className="flex items-baseline justify-between gap-3">
        {row.href ? (
          <Link
            href={row.href}
            prefetch={false}
            className={cn(
              focusRing,
              "inline-flex min-h-10 min-w-0 items-center text-base font-semibold underline underline-offset-4"
            )}
          >
            {name}
            <span className="sr-only"> in {year}</span>
          </Link>
        ) : (
          <span className="inline-flex min-h-10 min-w-0 items-center text-base font-semibold">
            {name}
          </span>
        )}
        <span className="flex flex-none items-baseline gap-1">
          <span className={cn(styles.total, "text-2xl leading-none tabular-nums")}>
            {number.format(row.filmCount)}
          </span>
          <span className="text-xs text-muted-foreground">
            {row.filmCount === 1 ? "film" : "films"}
          </span>
        </span>
      </p>
      <Bar share={row.filmCount / max} />
      {row.top && (
        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <span className="flex-none">Most voted:</span>
          <Link href={row.top.href} prefetch={false} className={cn(textLink, "min-w-0")}>
            <span className="truncate">{row.top.title}</span>
          </Link>
        </p>
      )}
    </li>
  );
}

function Genres({ data }: { data: ScopeYearData }) {
  const { genres, sample, filmCount, scope, year } = data;
  if (genres.length === 0) return null;
  const max = Math.max(1, ...genres.map((row) => row.count));
  return (
    <section aria-labelledby="genre-heading" className="space-y-5">
      <Intro id="genre-heading" heading={`Genres of ${scopeFilmsPhrase(scope)} in ${year}`}>
        {sample.whole
          ? `Genres of all ${number.format(sample.size)} films counted above, as tagged on TMDB. A film can count toward more than one genre.`
          : `Genres among ${number.format(sample.size)} of the ${number.format(filmCount)} films counted above, as tagged on TMDB: the twenty most voted of each month, with the highest-grossing and the highest-scored. It is a sample that leans toward the films with the most votes, not every film, and a film can count toward more than one genre.`}
      </Intro>
      <ol className="grid max-w-5xl gap-x-12 gap-y-3 md:grid-cols-2">
        {genres.map((genre) => (
          <li
            key={genre.id}
            className="grid grid-cols-[7.5rem_minmax(0,1fr)_5rem] items-center gap-3"
          >
            <span className="truncate text-sm font-semibold md:text-base">{genre.name}</span>
            <Bar share={genre.count / max} />
            <span className="text-right text-sm tabular-nums">
              <span className="font-semibold">{genre.count}</span>{" "}
              <span className="text-muted-foreground">({percent(genre.count, sample.size)}%)</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function JumpList({
  label,
  scopes,
  year,
  current,
}: {
  label: string;
  scopes: readonly Scope[];
  year: number;
  current: Scope;
}) {
  const others = scopes.filter(
    (scope) => !(scope.type === current.type && scope.code === current.code)
  );
  if (others.length === 0) return null;
  return (
    <details className={cn(styles.countryBlock, "px-3.5")}>
      <summary
        className={cn(focusRing, "flex min-h-12 cursor-pointer items-center text-sm font-semibold")}
      >
        {label}
      </summary>
      <ul className="flex flex-wrap gap-x-4 pb-3">
        {others.map((scope) => (
          <li key={scope.slug}>
            <Link
              href={scopePath(scope, year)}
              prefetch={false}
              className={cn(textLink, "text-sm")}
            >
              {scope.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Section({ children }: { children: ReactNode }) {
  return (
    <div className={cn(PAGE_PADDING_X, "space-y-14 py-12 md:space-y-20 md:py-16")}>{children}</div>
  );
}

export function ScopeYearPage({
  data,
  jump,
  hooks,
}: {
  data: ScopeYearData;
  jump: ScopeJump;
  /** AI one-liners for the lead cards, top grosses and months (`scopeHookTitles`). */
  hooks: TitleHooks;
}) {
  const { scope, year, filmCount, mostVoted, best, gross, series, neighbours } = data;
  const country = scope.type === "country";
  const phrase = scopeFilmsPhrase(scope);
  const heading = scopeHeading(scope, year);
  const over = isYearOver(year);
  const maxGross = Math.max(1, ...gross.map((row) => row.revenue));
  const [grossLead, ...grossRest] = gross;
  const seriesHeading = country
    ? `Series from ${scope.name} that premiered in ${year}`
    : `${scope.name}-language series that premiered in ${year}`;

  return (
    <div
      className={cn(styles.page, yearDisplay.variable, "dark min-h-dvh text-foreground md:pt-14")}
      // The whole page is black, so the status bar stays black too (ThemeColorSync).
      data-hero-root
    >
      <JsonLd
        data={breadcrumbList([
          { name: "Home", path: "/" },
          { name: "Spotlight", path: SPOTLIGHT_PATH },
          { name: heading },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${heading} with the most votes on TMDB`,
          numberOfItems: mostVoted.length,
          itemListElement: mostVoted.map((title, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: title.title,
            url: `${SITE_URL}${title.href}`,
          })),
        }}
      />

      <header
        className={cn(
          styles.hero,
          PAGE_PADDING_X,
          "pt-[calc(env(safe-area-inset-top,0px)+1rem)] md:pt-6"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-4">
          <p className="text-sm text-muted-foreground">
            <Link href={SPOTLIGHT_PATH} className={cn(textLink, "font-semibold")}>
              Spotlight
            </Link>
            <span aria-hidden="true" className="px-2">
              /
            </span>
            {country ? "A country in a year" : "A language in a year"}
          </p>
          <YearSwitcher scope={scope} year={year} neighbours={neighbours} label="Other years" />
        </div>

        <h1>
          {/* The numerals are cut out of stills from the scope's most voted films. */}
          <YearNumerals year={year} stills={data.stills} />
          <span className="mt-5 flex items-center gap-3 md:gap-4">
            <Flag scope={scope} />
            <span
              className={cn(
                styles.display,
                "text-4xl leading-none font-black tracking-tight text-balance uppercase sm:text-5xl md:text-6xl"
              )}
            >
              {phrase}
            </span>
          </span>
        </h1>

        <FigureLine
          className="mt-6"
          figure={number.format(filmCount)}
          unit={`feature films${over ? "" : " so far"}`}
          figureClassName={styles.lensFigure}
          noteId="scope-figure"
          note={
            country
              ? `${COUNTRY_FILM_SENTENCE} ${COUNTRY_LIMIT_SENTENCE}`
              : `${FILM_SENTENCE} A film's language is the one original language TMDB lists for it, so a film dubbed into ${scope.name} is not counted.`
          }
        />
        <p className="mt-3 max-w-2xl text-base leading-snug text-foreground/90 md:text-lg">
          {country
            ? `TMDB lists that many new feature films from ${scope.name} with a cinema release there ${yearSpan(year)}.`
            : `TMDB lists that many feature films in ${scope.name} released ${yearSpan(year)}, from every country.`}
        </p>
      </header>

      <Section>
        <CrossCut data={data} />

        <section aria-labelledby="voted-heading" className="space-y-6">
          <Intro id="voted-heading" heading={`The most voted ${phrase} of ${year}`}>
            The {mostVoted.length} of the films counted above with the most votes on TMDB, with
            their TMDB user score where at least {SCOPE_SCORE_FLOOR_MIN} people have voted. Votes
            are TMDB users rating a film, not an audience figure.
          </Intro>
          <RankedTitles titles={mostVoted} caption={scoreCaption} hooks={hooks} />
        </section>

        <section aria-labelledby="best-heading" className="space-y-6">
          <Intro id="best-heading" heading={`The highest-scored ${phrase} of ${year}`}>
            Ranked by TMDB user score. Only films with at least {number.format(best.floor)} votes on
            TMDB are ranked: a tenth of the votes of the most voted film here, and never fewer than{" "}
            {SCOPE_SCORE_FLOOR_MIN}, so a handful of early votes cannot put a film on top.
          </Intro>
          {best.films.length > 0 ? (
            <RankedTitles titles={best.films} caption={scoreCaption} hooks={hooks} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No film here has {number.format(best.floor)} votes on TMDB{over ? "." : " yet."}
            </p>
          )}
        </section>

        {gross.length > 0 && (
          <section aria-labelledby="gross-heading" className="space-y-5">
            <Intro id="gross-heading" heading="At the box office">
              Worldwide gross as reported to TMDB by its contributors, for the {gross.length} of
              these films with the highest reported gross. Many films have no gross on TMDB, so this
              is not a full chart
              {over ? "." : ", and films still in cinemas will climb."}
            </Intro>
            {/* The #1 film is a lead card with our one-liner; the bars start at 2. */}
            <div className="space-y-8">
              {grossLead && (
                <LeadTitle
                  title={grossLead}
                  caption={[
                    `${compactMoney.format(grossLead.revenue)} worldwide gross`,
                    formatDay(grossLead.date),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  hook={hookFor(hooks, grossLead)}
                />
              )}
              {grossRest.length > 0 && (
                <GrossList
                  rows={grossRest.map((row, index) => ({
                    id: row.id,
                    title: row.title,
                    href: row.href,
                    posterPath: row.posterPath,
                    note: formatDay(row.date) ?? "Date not listed",
                    gross: compactMoney.format(row.revenue),
                    share: row.revenue / maxGross,
                    // Rank index + 2: the lead is rank 1 and takes the first hook.
                    hook: index + 1 < GROSS_HOOK_ROWS ? hookFor(hooks, row) : null,
                  }))}
                  start={2}
                />
              )}
            </div>
          </section>
        )}
      </Section>

      <CalendarStrip
        months={data.months}
        yearOver={over}
        className=""
        hooks={hooks}
        unit={country ? "cinema releases" : "feature films"}
        caption={`For each month of ${year}, how many of the films counted above were first released in it, the one of them with the most TMDB votes, and the most voted series that premiered. A film is placed by its primary release date on TMDB, its first opening anywhere, so each film is in one month.${over ? "" : country ? " A month that has not begun shows nothing." : " A month that has not begun shows nothing, and the newest months will rise as films gather their first votes."}`}
      />

      <Section>
        <Genres data={data} />

        {series.titles.length > 0 && (
          <section aria-labelledby="series-heading" className="space-y-6">
            <Intro
              id="series-heading"
              heading={seriesHeading}
              lead={`TMDB lists ${number.format(series.count)} ${SERIES_PHRASE} ${country ? `from ${scope.name}` : `in ${scope.name}`} that first aired ${yearSpan(year)}.`}
            >
              {`These are the ${series.titles.length} with the most votes on TMDB, with the premiere date. ${SERIES_SENTENCE}`}
            </Intro>
            <RankedTitles
              titles={series.titles}
              caption={premiereCaption}
              hooks={hooks}
              className="sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-8 xl:grid-cols-8"
            />
          </section>
        )}

        <section aria-labelledby="more-heading" className="space-y-4">
          <Intro
            id="more-heading"
            heading={`More of ${year}, and other years`}
            lead={`The same page for another year, another country or another language.${
              jump.complete
                ? " The lists hold every country and language with a page this year."
                : " For this year the lists hold the larger film industries and languages only."
            }`}
          />
          <YearSwitcher
            scope={scope}
            year={year}
            neighbours={neighbours}
            label="Other years, again"
          />
          <div className="grid max-w-5xl items-start gap-3 md:grid-cols-2">
            <JumpList
              label={`Another country in ${year}`}
              scopes={jump.countries}
              year={year}
              current={scope}
            />
            <JumpList
              label={`Another language in ${year}`}
              scopes={jump.languages}
              year={year}
              current={scope}
            />
          </div>
        </section>
      </Section>
    </div>
  );
}
