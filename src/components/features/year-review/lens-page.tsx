import { PAGE_PADDING_X } from "@/lib/design";
import { NO_HOOKS, type TitleHooks } from "@/lib/features/title-hooks";
import { cn } from "@/lib/utils";
import { getTitleHooks } from "@/server/services/title-hooks";
import {
  getBest,
  getBoxOffice,
  getCalendar,
  getCountries,
  getGenres,
  getPeople,
  getStreaming,
} from "@/server/services/year-review";
import { BestLens } from "./lens-best";
import { BoxOfficeLens } from "./lens-box-office";
import { CalendarLens, CalendarStrip } from "./lens-calendar";
import { CountriesLens } from "./lens-countries";
import { getLensView } from "./lens-data";
import { GenresLens } from "./lens-genres";
import { bestHookTitles, boxOfficeHookTitles, calendarHookTitles } from "./lens-hooks";
import { LensHeader, LensJsonLd, MoreLenses } from "./lens-parts";
import { PeopleLens } from "./lens-people";
import { StreamingLens } from "./lens-streaming";
import { isYearOver, type LensSlug } from "./lenses";

/*
 * SPIKE: one lens of the year in review, as its own page. The header is the
 * hub card blown up (same title, figure and art, same view-transition names),
 * the detail sits below, and "More of the year" links to every other lens.
 * Each loader is request-cached, so the view and the body share one fetch.
 */

/**
 * The AI one-liners the lens shows (its lead cards, top grosses, months), in
 * one read-only query. The loaders are request-cached, so this reads the same
 * data the body renders and adds no TMDB call.
 */
async function lensHooks(year: number, slug: LensSlug): Promise<TitleHooks> {
  switch (slug) {
    case "best":
      return getTitleHooks(bestHookTitles(await getBest(year)));
    case "box-office":
      return getTitleHooks(boxOfficeHookTitles(await getBoxOffice(year)));
    case "calendar":
      return getTitleHooks(calendarHookTitles((await getCalendar(year)).months));
    default:
      return NO_HOOKS;
  }
}

async function LensBody({
  year,
  slug,
  hooks,
}: {
  year: number;
  slug: LensSlug;
  hooks: TitleHooks;
}) {
  switch (slug) {
    case "box-office":
      return <BoxOfficeLens year={year} data={await getBoxOffice(year)} hooks={hooks} />;
    case "best":
      return <BestLens year={year} data={await getBest(year)} hooks={hooks} />;
    case "countries":
      return <CountriesLens year={year} data={await getCountries(year)} />;
    case "people":
      return <PeopleLens year={year} data={await getPeople(year)} />;
    case "streaming":
      return <StreamingLens year={year} data={await getStreaming(year)} />;
    case "calendar":
      return <CalendarLens year={year} data={await getCalendar(year)} />;
    case "genres":
      return <GenresLens year={year} data={await getGenres(year)} />;
  }
}

export async function LensPage({ year, slug }: { year: number; slug: LensSlug }) {
  const view = await getLensView(year, slug);
  const hooks = await lensHooks(year, slug);
  return (
    <>
      <LensJsonLd year={year} view={view} />
      <LensHeader view={view} />
      {slug === "calendar" && (
        <CalendarStrip
          months={(await getCalendar(year)).months}
          yearOver={isYearOver(year)}
          hooks={hooks}
        />
      )}
      <div className={cn(PAGE_PADDING_X, "space-y-14 pb-12 pt-12 md:space-y-20 md:pt-16")}>
        <LensBody year={year} slug={slug} hooks={hooks} />
        <MoreLenses year={year} current={slug} />
      </div>
    </>
  );
}
