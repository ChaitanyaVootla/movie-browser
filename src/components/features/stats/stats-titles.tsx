/* eslint-disable @next/next/no-img-element -- TMDB posters as lazy <img> (image optimization is off globally) */
import Link from "next/link";
import { Clock, Hourglass, Ruler } from "lucide-react";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { PosterTile } from "@/components/features/home/rows/cards";
import { PersonTile } from "@/components/features/person/person-tile";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { formatRuntime, plural, type StatsPerson, type StatsReport, type StatsTitle } from "@/lib/stats/report";

/*
 * Title and people rows of the stats pages. Posters are the site's one poster
 * card (`PosterTile`) with a caption and one line; no viewer marks (every
 * title here is one the stats' owner watched, so the scoop would say nothing,
 * and grey would read as disabled).
 */

const ROW = "-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-hide md:mx-0 md:gap-4 md:px-0";
const TILE = "w-[112px] sm:w-[128px] md:w-[140px]";

export function TitleRow({
  label,
  titles,
}: {
  /** A small heading over the row (inside a section). */
  label?: string;
  titles: (StatsTitle & { sub: string })[];
}) {
  if (titles.length === 0) return null;
  return (
    <div className="min-w-0">
      {label && <h3 className="mb-3 text-sm font-semibold">{label}</h3>}
      <div className={ROW}>
        {titles.map((t) => (
          <PosterTile
            key={`${t.kind}-${t.id}`}
            className={TILE}
            item={{
              id: t.id,
              mediaType: t.kind === "movie" ? "movie" : "tv",
              title: t.title,
              href: t.href,
              posterPath: t.posterPath,
              backdropPath: null,
            }}
            caption
            sub={t.sub}
            marks="none"
            dim={false}
          />
        ))}
      </div>
    </div>
  );
}

export function ShowsSection({ report }: { report: StatsReport }) {
  if (report.topSeries.length === 0) return null;
  return (
    <section className="space-y-4">
      <SectionHeading>Most watched shows</SectionHeading>
      <TitleRow
        titles={report.topSeries.map((s) => ({
          ...s,
          sub: `${plural(s.episodes, "episode")}${s.hours > 0 ? `, ${s.hours} h` : ""}`,
        }))}
      />
    </section>
  );
}

export function RewatchSection({ report }: { report: StatsReport }) {
  if (report.rewatches.champions.length === 0) return null;
  return (
    <section className="space-y-4">
      <SectionHeading>Watched again</SectionHeading>
      <TitleRow
        titles={report.rewatches.champions.map((t) => ({
          ...t,
          sub: t.kind === "movie" ? `${plural(t.count, "rewatch", "rewatches")}` : `${plural(t.count, "episode")} again`,
        }))}
      />
    </section>
  );
}

function RecordCard({
  icon,
  label,
  value,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  title?: StatsTitle | null;
}) {
  const body = (
    <>
      {title?.posterPath ? (
        <img
          src={`${TMDB_IMAGE_BASE}/w92${title.posterPath}`}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-[72px] w-12 flex-shrink-0 rounded-lg bg-muted object-cover"
        />
      ) : (
        <span className="flex size-12 flex-shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">{icon}</span>
      )}
      <span className="min-w-0">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <span className="block text-base font-semibold tracking-tight tabular-nums">{value}</span>
        {title && (
          <span className="block truncate text-sm text-muted-foreground transition-colors group-hover:text-brand">{title.title}</span>
        )}
      </span>
    </>
  );
  const cls = "group flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 md:p-4";
  return title ? (
    <Link href={title.href} prefetch={false} className={`${cls} transition-colors hover:border-foreground/30`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function FilmsSection({ report }: { report: StatsReport }) {
  const f = report.films;
  if (f.averageRuntime === null && !f.longest && !f.oldest) return null;
  return (
    <section className="space-y-4">
      <SectionHeading>Films</SectionHeading>
      <div className="grid gap-3 sm:grid-cols-3 md:gap-4">
        {f.averageRuntime !== null && (
          <RecordCard icon={<Clock className="size-5" />} label="Average length" value={formatRuntime(f.averageRuntime)} />
        )}
        {f.longest && (
          <RecordCard icon={<Ruler className="size-5" />} label="Longest" value={formatRuntime(f.longest.runtime)} title={f.longest} />
        )}
        {f.oldest && (
          <RecordCard icon={<Hourglass className="size-5" />} label="Oldest" value={String(f.oldest.year)} title={f.oldest} />
        )}
      </div>
    </section>
  );
}

function PeopleRow({ people }: { people: StatsPerson[] }) {
  return (
    <div className={ROW}>
      {people.map((p) => (
        <PersonTile
          key={p.tmdbId}
          name={p.name}
          href={p.href}
          profilePath={p.profilePath}
          sub={plural(p.count, "title")}
        />
      ))}
    </div>
  );
}

export function PeopleSection({ report }: { report: StatsReport }) {
  if (report.actors.length === 0 && report.directors.length === 0) return null;
  return (
    <div className="grid gap-8 md:gap-10 xl:grid-cols-2">
      {report.actors.length > 0 && (
        <section className="min-w-0 space-y-4">
          <SectionHeading>Most watched actors</SectionHeading>
          <PeopleRow people={report.actors} />
        </section>
      )}
      {report.directors.length > 0 && (
        <section className="min-w-0 space-y-4">
          <SectionHeading>Most watched directors</SectionHeading>
          <PeopleRow people={report.directors} />
        </section>
      )}
    </div>
  );
}
