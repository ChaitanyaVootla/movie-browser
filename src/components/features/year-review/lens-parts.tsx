import Image from "next/image";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { FigureLine } from "@/components/features/spotlight/figure-line";
import { LeadTitle } from "@/components/features/spotlight/lead-title";
import { SeenCount } from "@/components/features/spotlight/viewer-state";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { hookFor, type TitleHooks } from "@/lib/features/title-hooks";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { Link as MorphLink } from "@/lib/view-transitions";
import type { YearTitle } from "@/server/services/year-review";
import { Expandable } from "./expandable";
import type { LensView } from "./lens-data";
import { LENSES, hubPath, lensPath, lensTransitionName, type LensSlug } from "./lenses";
import { PosterList } from "./poster-tile";
import { focusRing } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: pieces shared by the year-in-review hub and its lens pages.
 *
 * Links between the hub and the lenses use the view-transition `Link`
 * (`MorphLink`), which wraps the navigation in `document.startViewTransition`;
 * links to titles and people are plain `next/link` with `prefetch={false}`.
 *
 * The section heading with its info note (`Intro`), the bar, the figure line
 * and the lead card are shared with the country and language pages and live in
 * components/features/spotlight.
 */

/* ───────────── JSON-LD ───────────── */

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // "<" is escaped so a title can never close the script element.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

function itemList(name: string, entries: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: entries.length,
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      url: `${SITE_URL}${entry.path}`,
    })),
  };
}

/** Breadcrumb plus one ItemList per ranked list on the lens. */
export function LensJsonLd({ year, view }: { year: number; view: LensView }) {
  const lists = view.lists.filter((list) => list.entries.length > 0);
  return (
    <>
      <JsonLd
        data={breadcrumbList([
          { name: "Home", path: "/" },
          { name: `${year} in film and TV`, path: hubPath(year) },
          { name: view.heading },
        ])}
      />
      {lists.map((list) => (
        <JsonLd key={list.name} data={itemList(list.name, list.entries)} />
      ))}
    </>
  );
}

/** The hub's own lists: the seven lens pages. */
export function HubJsonLd({ year, views }: { year: number; views: LensView[] }) {
  return (
    <>
      <JsonLd
        data={breadcrumbList([{ name: "Home", path: "/" }, { name: `${year} in film and TV` }])}
      />
      <JsonLd
        data={itemList(
          `${year} in film and TV`,
          views.map((view) => ({ name: view.heading, path: lensPath(year, view.slug) }))
        )}
      />
    </>
  );
}

/* ───────────── Small pieces ───────────── */

export function Thumb({ path, size = "w154" }: { path: string | null; size?: string }) {
  const src = tmdbImage(path, size);
  return (
    <span className="relative block aspect-[2/3] overflow-hidden rounded-md bg-muted">
      {src && <Image src={src} alt="" fill sizes="64px" unoptimized className="object-cover" />}
    </span>
  );
}

/**
 * A responsive poster grid. `ranked` renders an ordered list with numerals.
 * The list itself is a client leaf (poster-tile.tsx); this works out each
 * caption on the server and hands over the four fields a tile draws, not the
 * whole title record.
 */
export function PosterGrid({
  titles,
  caption,
  ranked = false,
  start,
  headCount,
  className,
}: {
  titles: YearTitle[];
  caption: (title: YearTitle) => string | null;
  ranked?: boolean;
  /** Rank of the first tile, when a lead card above the grid took rank 1. */
  start?: number;
  /** Tiles from this index on are hidden until an Expandable around the grid opens. */
  headCount?: number;
  className?: string;
}) {
  return (
    <PosterList
      items={titles.map((title) => ({
        title: title.title,
        href: title.href,
        posterPath: title.posterPath,
        caption: caption(title),
      }))}
      ranked={ranked}
      start={start}
      headCount={headCount}
      className={className}
    />
  );
}

/**
 * A ranked list of titles: the first one large, with our one-liner when it has
 * one (`LeadTitle`), then the rest as a poster grid numbered from 2.
 *
 * `expand` puts the grid past `headCount` tiles behind a "Show all" button
 * (the hub's medium cut); the lead is never behind it.
 */
export function RankedTitles({
  titles,
  caption,
  hooks,
  headCount,
  expand,
  className,
}: {
  titles: YearTitle[];
  caption: (title: YearTitle) => string | null;
  hooks: TitleHooks;
  /** Grid tiles shown before `expand`'s button. */
  headCount?: number;
  expand?: { id: string; more: string; less: string };
  /** Grid columns, when not the default poster grid. */
  className?: string;
}) {
  const [lead, ...rest] = titles;
  if (!lead) return null;
  const cut = expand !== undefined && headCount !== undefined && rest.length > headCount;
  const grid = (
    <PosterGrid
      titles={rest}
      caption={caption}
      ranked
      start={2}
      headCount={cut ? headCount : undefined}
      className={className}
    />
  );
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        {/* "You have seen 7 of 20", once the viewer's library is in; nothing before. */}
        <SeenCount
          hrefs={titles.map((title) => title.href)}
          className="block text-sm font-medium"
        />
        <LeadTitle title={lead} caption={caption(lead)} hook={hookFor(hooks, lead)} />
      </div>
      {rest.length > 0 &&
        (cut ? (
          <Expandable id={expand.id} more={expand.more} less={expand.less}>
            {grid}
          </Expandable>
        ) : (
          grid
        ))}
    </div>
  );
}

/* ───────────── The lens page header ───────────── */

/**
 * Four posters or portraits in a row, beside the lens page header. It has no
 * view-transition name: nothing on the hub pairs with it.
 */
export function ArtStrip({
  paths,
  priority = false,
  className,
}: {
  paths: string[];
  priority?: boolean;
  className?: string;
}) {
  if (paths.length === 0) return null;
  return (
    <div className={cn(styles.artStrip, className)} aria-hidden="true">
      {paths.map((path) => (
        <span key={path} className={styles.artFrame}>
          <Image
            src={`${tmdbImage(path, "w342")}`}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 7rem, 22vw"
            unoptimized
            className="object-cover"
          />
        </span>
      ))}
    </div>
  );
}

/**
 * The top of a lens page. Its title and figure carry the same view-transition
 * names as that lens's section header on the hub, so the two morph into each other.
 */
export function LensHeader({ view }: { view: LensView }) {
  return (
    <header
      className={cn(
        PAGE_PADDING_X,
        "grid gap-x-12 gap-y-6 pt-6 md:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-end"
      )}
    >
      <div className="min-w-0 space-y-3">
        <h1
          className="w-fit text-2xl font-semibold tracking-tight text-balance sm:text-3xl md:text-4xl"
          style={{ viewTransitionName: lensTransitionName(view.slug, "title") }}
        >
          {view.heading}
        </h1>
        <FigureLine
          figure={view.figure}
          unit={view.unit}
          figureClassName={styles.lensFigure}
          figureStyle={{ viewTransitionName: lensTransitionName(view.slug, "figure") }}
          noteId={`${view.slug}-figure`}
          note={view.note}
        />
        <p className="max-w-2xl text-base leading-snug text-foreground/90 md:text-lg">
          {view.context}
        </p>
      </div>
      <ArtStrip paths={view.art} priority />
    </header>
  );
}

/** "More of the year": every other lens, and the way back to the hub. */
export function MoreLenses({ year, current }: { year: number; current: LensSlug }) {
  const others = LENSES.filter((lens) => lens.slug !== current);
  return (
    <nav aria-labelledby="more-heading" className="space-y-4">
      <SectionHeading>
        <span id="more-heading">More of {year}</span>
      </SectionHeading>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((lens) => (
          <li key={lens.slug} className={styles.moreCard}>
            <h3
              className="w-fit text-base font-semibold tracking-tight"
              style={{ viewTransitionName: lensTransitionName(lens.slug, "title") }}
            >
              <MorphLink href={lensPath(year, lens.slug)} className={styles.lensCardLink}>
                {lens.heading(year)}
              </MorphLink>
            </h3>
            <p className="text-sm text-muted-foreground">{lens.blurb}</p>
          </li>
        ))}
      </ul>
      <p>
        <MorphLink
          href={hubPath(year)}
          className={cn(
            focusRing,
            "inline-flex min-h-10 items-center text-sm font-semibold underline-offset-4 hover:underline"
          )}
        >
          {year} in film and TV: the overview
        </MorphLink>
      </p>
    </nav>
  );
}
