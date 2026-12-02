import Image from "next/image";
import Link from "next/link";
import { Intro } from "@/components/features/spotlight/intro";
import { SCOPE_MIN_FILMS, scopeByCode, scopePath } from "@/lib/features/scopes";
import { flagUrl } from "@/lib/flags";
import { cn } from "@/lib/utils";
import { Link as MorphLink } from "@/lib/view-transitions";
import type { CountriesData, YearCountry } from "@/server/services/year-review";
import { COUNTRY_FILM_SENTENCE, COUNTRY_LIMIT_SENTENCE } from "./definitions";
import { Thumb } from "./lens-parts";
import { lensPath, yearSpan, type LensDepth } from "./lenses";
import hubStyles from "./year-hub.module.css";
import { WorldSection } from "./world-section";
import { number, textLink } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/countries. The globe and the country list (a client
 * island; the list is server-rendered), then one block per country with its
 * five films with the most TMDB votes. Countries are ranked by `filmCount`: a
 * country's own cinema releases as listed on TMDB (definitions.ts has the
 * definition, why it is this one, and how far it is from national tallies).
 * Wherever the counts are shown, the definition and that caveat are stated
 * once beside them. Each block has its own anchor (`#in`, `#us`), is a
 * closed disclosure on a phone and is simply open from tablet width up (see
 * `.countryBlock` in year.module.css). On the hub (`depth="hub"`) it is the
 * globe (coloured by every country) beside the list: the top 12 shown, the
 * rest behind "Show all". The per-country blocks (five films for each of ~47
 * countries) are too heavy for the hub and stay on this lens's own page: the
 * one link on the hub that leaves it, and it says so.
 */

/** Countries listed beside the globe in the hub section before "Show all". */
const HUB_COUNTRIES = 12;

/** The country's own page for the year, when it has enough films to have one. */
function countryPage(country: YearCountry, year: number): string | null {
  const scope = scopeByCode("country", country.code);
  return scope && country.filmCount >= SCOPE_MIN_FILMS ? scopePath(scope, year) : null;
}

/** Anchor for a country block: its ISO code, lowercased. */
function countryAnchor(code: string): string {
  return code.toLowerCase();
}

function CountryBlock({ country, year }: { country: YearCountry; year: number }) {
  const flag = flagUrl(country.code);
  const page = countryPage(country, year);
  return (
    <details id={countryAnchor(country.code)} className={cn(styles.countryBlock, styles.anchor)}>
      <summary className={styles.countrySummary}>
        {flag ? (
          <Image
            src={flag}
            alt=""
            width={40}
            height={30}
            unoptimized
            className="h-[30px] w-10 rounded-sm object-cover"
          />
        ) : (
          <span aria-hidden="true" />
        )}
        <h3 className="truncate text-base font-semibold">{country.name}</h3>
        <span className="flex items-baseline gap-1">
          <span className={cn(styles.total, "text-2xl leading-none tabular-nums")}>
            {number.format(country.filmCount)}
          </span>
          <span className="text-xs text-muted-foreground">
            {country.filmCount === 1 ? "film" : "films"}
          </span>
        </span>
        <span className={styles.countryChevron} aria-hidden="true" />
      </summary>
      <div className="px-3.5 pb-3">
        <p className="pb-2 text-xs text-muted-foreground">
          Its {year} cinema releases with the most votes on TMDB
        </p>
        <ol className="space-y-1">
          {country.films.map((film, index) => (
            <li
              key={film.id}
              className="grid grid-cols-[1.25rem_2.25rem_minmax(0,1fr)_auto] items-center gap-x-2.5"
            >
              <span
                className={cn(styles.rank, "text-xl leading-none tabular-nums")}
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <Thumb path={film.posterPath} size="w92" />
              <Link href={film.href} prefetch={false} className={cn(textLink, "min-w-0 text-sm")}>
                <span className="truncate">{film.title}</span>
              </Link>
              {film.score !== null && (
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {film.score.toFixed(1)}
                </span>
              )}
            </li>
          ))}
        </ol>
        {page && (
          <p className="pt-1">
            <Link href={page} prefetch={false} className={cn(textLink, "text-sm font-semibold")}>
              {country.name} in {year}: languages, box office and series
            </Link>
          </p>
        )}
      </div>
    </details>
  );
}

export function CountriesLens({
  year,
  data,
  depth = "full",
}: {
  year: number;
  data: CountriesData;
  depth?: LensDepth;
}) {
  const { countries } = data;
  if (countries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No {year} releases are listed on TMDB by country yet.
      </p>
    );
  }
  // The globe is coloured by every country, on the hub too: about 50 small rows.
  const globeCountries = countries.map((country) => ({
    code: country.code,
    name: country.name,
    filmCount: country.filmCount,
    pageHref: countryPage(country, year),
    topTitle: country.films[0]?.title ?? null,
    topHref: country.films[0]?.href ?? null,
  }));
  if (depth === "hub") {
    const listed = Math.min(HUB_COUNTRIES, countries.length);
    return (
      <section aria-labelledby="world-heading" className="space-y-1">
        <Intro
          id="world-heading"
          level="h3"
          heading="Around the world"
          lead={`${countries.length} countries, ranked by their own cinema releases ${yearSpan(year)}, the top ${listed} shown.`}
        >
          {COUNTRY_FILM_SENTENCE} {COUNTRY_LIMIT_SENTENCE}
        </Intro>
        <WorldSection countries={globeCountries} listLimit={HUB_COUNTRIES} />
        <p className="pt-8">
          <MorphLink
            href={lensPath(year, "countries")}
            className={cn(
              hubStyles.pillAction,
              "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            )}
          >
            Top films from every country (opens its own page)
            <span className={hubStyles.pillArrow} aria-hidden="true" />
          </MorphLink>
        </p>
      </section>
    );
  }
  return (
    <>
      <section aria-labelledby="world-heading" className="space-y-1">
        <Intro
          id="world-heading"
          heading="Around the world"
          lead={`${countries.length} countries, ranked by their own cinema releases ${yearSpan(year)}.`}
        >
          {COUNTRY_FILM_SENTENCE} {COUNTRY_LIMIT_SENTENCE}
        </Intro>
        {/* Client island: the list is server-rendered, the globe loads beside it. */}
        <WorldSection detailAnchors countries={globeCountries} />
      </section>

      <section aria-labelledby="country-films-heading" className="space-y-5">
        <Intro id="country-films-heading" heading="The top five films from each country">
          For each country, its count and the five of those films with the most votes on TMDB, with
          their TMDB user score where at least 50 people have voted. A co-production appears under
          every country that made it and released it in cinemas.
        </Intro>
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {countries.map((country) => (
            <CountryBlock key={country.code} country={country} year={year} />
          ))}
        </div>
      </section>
    </>
  );
}
