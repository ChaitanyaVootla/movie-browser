import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { RatingsBar } from "@/components/features/media/ratings-bar";
import { CARD_ONE_LINER_ON_IMAGE, OVERLINE, PAGE_PADDING_X } from "@/lib/design";
import { formatShortDate } from "@/lib/release-state";
import { cn } from "@/lib/utils";
import type { HomeAnniversary, HomeFeature, HomePerson, HomeTitle } from "./types";
import { VoteChip, dayParts, runtimeLabel, yearOf } from "./shared";
import { BackdropTile, PosterTile, TitleImage, TitleLogo } from "./cards";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { PersonTile } from "@/components/features/person/person-tile";

/*
 * The home page sections that need no client state (DESIGN.md -> Home page).
 * Every section pads itself (`pad`), so its row can run to the screen edge.
 * None of them reads the clock: the page is cached for hours. The viewer's own
 * state (watched, rating, watchlist, series progress) comes in through the
 * card primitives (`cards.tsx`, `ViewerMarks`), after hydration only.
 */

/** A group of sections under one quiet label. */
export function HomeChapter({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-10 md:space-y-12">
      <div className={cn("flex items-center gap-4", PAGE_PADDING_X)}>
        <p className={OVERLINE}>{label}</p>
        <span className="h-px flex-1 bg-border" />
      </div>
      {children}
    </section>
  );
}

/** The one full-width strip a page may have, one lightness step up. */
export function HomeBand({ children }: { children: ReactNode }) {
  return <div className="border-y border-border bg-surface py-10">{children}</div>;
}

/* ───────────────────────── Top 10, ranked ───────────────────────── */

export function TopTen({ items, pad = "" }: { items: HomeTitle[]; pad?: string }) {
  if (items.length === 0) return null;
  return (
    <MediaScroller title="Top 10 this week" contentPadding={pad} gap="gap-4 md:gap-6">
      {items.map((item, i) => (
        <div key={`${item.mediaType}-${item.id}`} className="relative grid flex-shrink-0 grid-cols-[auto_auto] items-end">
          {/* The rank: solid, fading down, tucked a little behind the poster. */}
          <span
            aria-hidden
            className="-mr-2 mb-7 select-none bg-gradient-to-b from-foreground/85 to-foreground/20 bg-clip-text text-[6.5rem] font-black leading-[0.74] tracking-[-0.06em] text-transparent md:-mr-3 md:text-[8.5rem]"
          >
            {i + 1}
          </span>
          <PosterTile
            item={item}
            caption
            label={`Number ${i + 1}: ${item.title}`}
            className="z-10 w-[124px] md:w-[150px]"
            track={{ section: "top_10", position: i }}
          />
        </div>
      ))}
    </MediaScroller>
  );
}

/* ───────────────────── In theaters: lead + mosaic ───────────────────── */

/**
 * The lead as a picture (16:9, 640×360 from 1024px) and, beside it, a mosaic of
 * backdrop tiles in two rows that fills the rest of the width with MORE films,
 * not wider tiles (`repeat(auto-fill, minmax(260px, 1fr))`, extra rows
 * collapsed to 0 and clipped; the row gap is each tile's bottom padding, with
 * the list 12px taller than the lead, so the collapsed rows add no gaps): one column at 1024px, two at 1440px, four at
 * 2000px. A tile is the picture, its title and the TMDB score: no copy (the
 * home page is image-led). Phones: the lead, then the first four tiles two by two.
 */
export function TheaterMarquee({
  lead,
  rest,
  seeAllHref,
  pad = "",
}: {
  lead: HomeFeature;
  rest: HomeTitle[];
  seeAllHref: string;
  pad?: string;
}) {
  const meta = [runtimeLabel(lead.runtime), lead.genres.slice(0, 2).join(", ")].filter(Boolean);

  return (
    <section className={cn("space-y-4", pad)}>
      <div className="flex items-center justify-between gap-3">
        <SectionHeading>In theaters now</SectionHeading>
        <Link
          href={seeAllHref}
          className="flex items-center gap-1 text-sm text-brand transition-colors hover:text-brand/80"
        >
          Browse all
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-3">
        <article className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-muted sm:aspect-video lg:h-[360px]">
          <TitleImage
            item={lead}
            kind="backdrop-lg"
            className="transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <ViewerMarks id={lead.id} mediaType="movie" mark="chip" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 space-y-3 p-4 md:p-6">
            <h3>
              <Link
                href={lead.href}
                prefetch={false}
                className="after:absolute after:inset-0 after:content-['']"
              >
                <TitleLogo
                  title={lead.title}
                  logoPath={lead.logoPath}
                  size="w500"
                  className="max-h-16 max-w-[70%] md:max-h-20 md:max-w-[50%]"
                  textClassName="line-clamp-2 text-2xl font-bold tracking-tight text-white sm:text-3xl"
                />
              </Link>
            </h3>
            <p className={cn(CARD_ONE_LINER_ON_IMAGE, "max-w-md")}>{lead.oneLiner}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <RatingsBar ratings={lead.ratings} size="sm" maxVisible={4} className="relative z-10" />
              {meta.length > 0 && <p className="text-xs font-medium text-white/70">{meta.join(", ")}</p>}
            </div>
          </div>
        </article>

        {rest.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 max-lg:[&>li:nth-child(n+5)]:hidden lg:-mb-3 lg:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] lg:grid-rows-2 lg:auto-rows-[0] lg:gap-y-0 lg:overflow-hidden lg:[&>li]:pb-3">
            {rest.map((item, i) => (
              <li key={item.id} className="min-w-0">
                <TheaterTile item={item} position={i + 1} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TheaterTile({ item, position }: { item: HomeTitle; position: number }) {
  return (
    <BackdropTile
      item={item}
      heading="title"
      badge={<VoteChip rating={item.rating} />}
      className="h-full"
      artClassName="lg:aspect-auto lg:h-full"
      track={{ section: "in_theaters", position }}
    />
  );
}

/* ───────────────────── Coming soon: releases grouped by month ───────────────────── */

interface MonthGroup {
  key: string;
  label: string;
  items: HomeTitle[];
}

/** Consecutive releases of the same month, in date order. */
export function groupByMonth(items: HomeTitle[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const item of items) {
    const parts = dayParts(item.date);
    if (!parts) continue;
    const key = item.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: `${parts.month} ${parts.year}`, items: [item] });
  }
  return groups;
}

/**
 * One group per month: its name, one hairline that spans exactly that month's
 * cards, then the cards, each led by its date. A clear gap between months. The
 * date is printed, never counted from today (the page is cached for hours).
 */
export function ReleaseCalendar({
  items,
  seeAllHref,
  pad = "",
}: {
  items: HomeTitle[];
  seeAllHref: string;
  pad?: string;
}) {
  const months = groupByMonth(items);
  if (months.length === 0) return null;
  return (
    <MediaScroller
      title="Coming soon"
      contentPadding={pad}
      gap="gap-10 md:gap-14"
      seeAllHref={seeAllHref}
      seeAllLabel="Browse all"
    >
      {months.map((month) => (
        <div key={month.key} role="group" aria-label={month.label} className="flex-shrink-0">
          <p className="whitespace-nowrap text-sm font-semibold text-foreground">{month.label}</p>
          <div className="mt-2 h-px bg-border" aria-hidden />
          <ul className="mt-4 flex gap-4">
            {month.items.map((item, i) => {
              const parts = dayParts(item.date);
              if (!parts) return null;
              return (
                <li key={item.id} className="w-[124px] md:w-[140px]">
                  <PosterTile
                    item={item}
                    caption
                    source="tmdb"
                    track={{ section: "coming_soon", position: i }}
                    above={
                      <span className="mb-3 flex items-baseline gap-1.5">
                        <span className="text-2xl font-bold tabular-nums leading-none text-foreground">
                          {parts.day}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">{parts.weekday}</span>
                      </span>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </MediaScroller>
  );
}

/* ───────────────────── Billboards: large backdrop cards ───────────────────── */

export function Billboards({
  title,
  items,
  seeAllHref,
  pad = "",
}: {
  title: string;
  items: HomeTitle[];
  seeAllHref: string;
  pad?: string;
}) {
  if (items.length === 0) return null;
  return (
    <MediaScroller title={title} contentPadding={pad} seeAllHref={seeAllHref} seeAllLabel="Browse all">
      {items.map((item, i) => (
        <BackdropTile
          key={item.id}
          item={item}
          size="lg"
          oneLiner={item.oneLiner}
          kicker={
            item.oneLiner ? undefined : (
              <p className="line-clamp-1 text-xs font-medium text-white/70">
                {[yearOf(item.date), ...item.genres.slice(0, 2)].filter(Boolean).join(", ")}
              </p>
            )
          }
          badge={<VoteChip rating={item.rating} />}
          className="w-[84vw] max-w-[480px] sm:w-[420px] lg:w-[480px]"
          track={{ section: "trending_series", position: i }}
        />
      ))}
    </MediaScroller>
  );
}

/* ───────────────────── People: round portraits ───────────────────── */

export function PeopleRow({ people, pad = "" }: { people: HomePerson[]; pad?: string }) {
  if (people.length === 0) return null;
  return (
    <MediaScroller title="People in the news" contentPadding={pad} gap="gap-4 md:gap-6">
      {people.map((person) => (
        <PersonTile
          key={person.id}
          name={person.name}
          href={person.href}
          profilePath={person.profilePath}
          sub={person.knownFor[0]}
        />
      ))}
    </MediaScroller>
  );
}

/* ───────────────────── Anniversaries: picture tiles ───────────────────── */

/** The film's backdrop with how many years it has been and its title over it. */
export function Anniversaries({ items, pad = "" }: { items: HomeAnniversary[]; pad?: string }) {
  if (items.length === 0) return null;
  return (
    <MediaScroller title="Anniversaries this week" contentPadding={pad}>
      {items.map((item, i) => (
        <BackdropTile
          key={item.id}
          item={item}
          heading="title"
          className="w-[280px] md:w-[320px]"
          track={{ section: "anniversaries", position: i }}
          kicker={
            <span className="flex items-baseline gap-1.5 text-white">
              <span className="text-3xl font-bold tabular-nums leading-none tracking-tight">{item.years}</span>
              <span className="text-xs font-medium text-white/75">years, {formatShortDate(item.date)}</span>
            </span>
          }
        />
      ))}
    </MediaScroller>
  );
}
