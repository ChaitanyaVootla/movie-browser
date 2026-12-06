/* eslint-disable @next/next/no-img-element -- TMDB posters as lazy <img> (image optimization is off globally) */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ProfileStatsPreviewDTO } from "@/types/social";

const MONTH_INITIAL = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/**
 * The profile's teaser for `/u/<name>/stats`: the headline hours, four
 * figures, a year of months and the top genres, all one link. Pure
 * presentational (no hooks, no server APIs), so it renders in the cached
 * visitor HTML and in the owner's fresh client body alike. Hidden when
 * nothing public is logged.
 */
export function ProfileStatsPreview({
  username,
  displayName,
  preview,
}: {
  username: string;
  displayName: string;
  preview: ProfileStatsPreviewDTO;
}) {
  if (preview.films + preview.episodes === 0) return null;
  const max = Math.max(1, ...preview.months.map((m) => m.count));
  // Zeros say nothing in a teaser (a films-only diary has no "0 Episodes").
  const figures = [
    { value: preview.films, label: preview.films === 1 ? "Film" : "Films" },
    { value: preview.episodes, label: preview.episodes === 1 ? "Episode" : "Episodes" },
    { value: preview.showsFinished, label: "Shows finished" },
    { value: preview.longestStreakDays, label: "Day streak" },
  ].filter((f) => f.value > 0);

  return (
    <Link
      href={`/u/${username}/stats`}
      prefetch={false}
      aria-label={`${displayName}'s stats: ${preview.hours} hours watched`}
      className="group relative block overflow-hidden rounded-xl border bg-card transition-colors hover:border-foreground/30"
    >
      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8 md:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_auto]">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">Stats</p>
          <p className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
            {preview.hours.toLocaleString("en-US")} {preview.hours === 1 ? "hour" : "hours"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            watched
            {preview.genres.length > 0 ? `, mostly ${joinNames(preview.genres)}` : ""}.
          </p>
          <dl className="mt-4 grid grid-cols-4 gap-2">
            {figures.map((f) => (
              <div key={f.label} className="flex min-w-0 flex-col-reverse">
                <dt className="truncate text-xs font-medium text-muted-foreground">{f.label}</dt>
                <dd className="text-lg font-semibold tracking-tight tabular-nums">{f.value.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col justify-end">
          <div className="flex h-20 items-end gap-1" aria-hidden>
            {preview.months.map((m) => (
              <div
                key={m.month}
                className={cn("min-w-0 flex-1 rounded-t-sm", m.count > 0 ? "bg-brand/60 group-hover:bg-brand/80" : "bg-muted")}
                style={{ height: `${Math.max(m.count > 0 ? 6 : 3, (m.count / max) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex gap-1 border-t border-border pt-1.5" aria-hidden>
            {preview.months.map((m) => (
              <span key={m.month} className="min-w-0 flex-1 text-center text-[10px] font-medium text-muted-foreground">
                {MONTH_INITIAL[Number(m.month.slice(5, 7)) - 1]}
              </span>
            ))}
          </div>
          <p className="sr-only">
            Watches over the last 12 months: {preview.months.reduce((a, m) => a + m.count, 0)}.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 md:col-span-2 lg:col-span-1 lg:flex-col lg:items-end lg:justify-between">
          {preview.posters.length > 0 && (
            <div className="flex -space-x-4" aria-hidden>
              {preview.posters.slice(0, 4).map((p, i) => (
                <img
                  key={`${p}-${i}`}
                  src={`${TMDB_IMAGE_BASE}/w92${p}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-[72px] w-12 rounded-lg border-2 border-card bg-muted object-cover"
                />
              ))}
            </div>
          )}
          <span className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-foreground transition-colors group-hover:text-brand">
            See all stats
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function joinNames(names: string[]): string {
  const lower = names.map((n) => n.toLowerCase());
  if (lower.length <= 1) return lower[0] ?? "";
  return `${lower.slice(0, -1).join(", ")} and ${lower[lower.length - 1]}`;
}
