"use client";

import { useState } from "react";
import type { ControlSetEntry } from "@/lib/title-looks/control-set";

export interface Row extends ControlSetEntry {
  href: string;
  frozen: boolean;
}

const FILTERS = ["All", "Movies", "Series", "Custom candidates"] as const;
type Filter = (typeof FILTERS)[number];

function keep(f: Filter, r: Row): boolean {
  if (f === "Movies") return r.key.startsWith("movie:");
  if (f === "Series") return r.key.startsWith("series:");
  if (f === "Custom candidates") return r.customCandidate;
  return true;
}

export function ControlSetTable({
  rows,
  showFilters = true,
}: {
  rows: Row[];
  showFilters?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("All");
  const shown = rows.filter((r) => keep(filter, r));
  return (
    <div className="mt-6">
      {showFilters && (
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`min-h-10 rounded-full border px-4 text-sm ${filter === f ? "bg-foreground text-background" : "text-muted-foreground"}`}
            >
              {f}
            </button>
          ))}
          <span className="self-center text-sm text-muted-foreground">{shown.length} titles</span>
        </div>
      )}
      <ul className="mt-4 divide-y divide-white/10">
        {shown.map((r) => (
          <li key={r.key} className="flex items-center gap-4 py-3">
            <span className="w-8 text-right text-sm tabular-nums text-muted-foreground">
              {r.rank || "-"}
            </span>
            {r.posterPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://image.tmdb.org/t/p/w92${r.posterPath}`}
                alt=""
                width={46}
                height={69}
                className="h-[69px] w-[46px] rounded object-cover"
                loading="lazy"
              />
            ) : (
              <div className="h-[69px] w-[46px] rounded bg-white/10" />
            )}
            <div className="min-w-0 flex-1">
              <a
                href={r.href}
                target="_blank"
                rel="noreferrer"
                className="font-medium underline-offset-4 hover:underline"
              >
                {r.title}
              </a>
              <span className="ml-2 text-sm text-muted-foreground">
                {r.year ?? "n/a"} · {r.key.startsWith("series:") ? "series" : "movie"} ·{" "}
                {r.votes.toLocaleString()} votes · {r.voteAverage.toFixed(1)}
              </span>
              {r.customCandidate && (
                <p className="mt-1 text-sm">
                  <span className="mr-2 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs text-amber-300">
                    custom candidate
                  </span>
                  <span className="text-muted-foreground">{r.why}</span>
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
              <span>tier: {r.tier}</span>
              <span>{r.frozen ? "frozen look" : "not authored"}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
