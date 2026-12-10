"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { OVERLINE } from "@/lib/design";
import { cn } from "@/lib/utils";
import {
  compactVotes,
  countCandidates,
  countsLine,
  DEFAULT_CANDIDATE_FILTER,
  filterCandidates,
  POPULAR_RESCUE,
  VOTE_PRESETS,
  type CandidateFilter,
  type CandidateRow,
} from "./candidate-filter";

const KIND_LABEL: Record<CandidateRow["kind"], string> = {
  prop: "Prop",
  atmosphere: "Atmosphere",
  none: "Nothing",
  wait: "Wait",
};
const KIND_CLASS: Record<CandidateRow["kind"], string> = {
  prop: "bg-primary/15 text-primary",
  atmosphere: "bg-muted text-foreground",
  none: "border border-border text-muted-foreground",
  wait: "border border-dashed border-border text-muted-foreground",
};

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "min-h-10 rounded-full border border-border px-3 text-xs md:min-h-8",
        on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-full text-xs text-muted-foreground md:w-16 md:shrink-0">{label}</span>
      {children}
    </div>
  );
}

function CandidateItem({ r }: { r: CandidateRow }) {
  return (
    <li>
      <a
        href={r.href}
        target="_blank"
        rel="noreferrer"
        data-candidate={r.key}
        className="flex gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
      >
        {r.posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w92${r.posterPath}`}
            alt=""
            width={40}
            height={60}
            className="h-[60px] w-10 shrink-0 rounded object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-[60px] w-10 shrink-0 rounded bg-muted" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-medium">{r.title}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {r.year ?? "no date"} · {r.type === "tv" ? "series" : "movie"} · {compactVotes(r.votes)} votes · pop{" "}
              {Math.round(r.popularity)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className={cn("rounded-full px-2 py-0.5 font-medium", KIND_CLASS[r.kind])}>{KIND_LABEL[r.kind]}</span>
            {!r.released && (
              <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-destructive">
                Unreleased{r.releaseDate ? ` · ${r.releaseDate}` : ""}
              </span>
            )}
            {r.done && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                Done{r.doneAs && r.doneAs !== "look" ? ` · ${r.doneAs}` : r.doneAs === "look" ? " · authored look" : ""}
              </span>
            )}
            {(r.kind === "prop" || r.kind === "atmosphere") && !r.done && (
              <span className="rounded-full border border-border px-2 py-0.5 tabular-nums text-muted-foreground">
                Effort {r.effort} · P{r.priority}
              </span>
            )}
            {r.reuseLabel && !r.done && (
              <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">Reuses {r.reuseLabel}</span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{r.idea}</p>
        </div>
      </a>
    </li>
  );
}

/**
 * "Proposed next": the pool of titles that could get a hand-made prop and the
 * director's proposal for each, with filters that show how the list changes.
 * Static data only. Collapsed it is one row above the review groups; open it
 * sits in the list on a phone and over the page frame on desktop.
 */
export function CandidatesPanel({
  rows,
  fetchedOn,
  open,
  onOpenChange,
}: {
  rows: CandidateRow[];
  fetchedOn: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [filter, setFilter] = useState<CandidateFilter>(DEFAULT_CANDIDATE_FILTER);
  const set = (patch: Partial<CandidateFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const shown = useMemo(() => filterCandidates(rows, filter), [rows, filter]);
  const counts = useMemo(() => countCandidates(shown), [shown]);
  const poolCounts = useMemo(() => countCandidates(rows.filter((r) => !r.done)), [rows]);

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        data-testid="proposed-toggle"
        className="flex min-h-14 w-full items-center gap-3 border-b border-border bg-primary/10 px-4 py-2 text-left hover:bg-primary/15"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Proposed next</span>
          <span className="block truncate text-xs text-muted-foreground">Not done yet · {countsLine(poolCounts)}</span>
        </span>
        <ChevronRight className={cn("size-4 shrink-0 transition-transform", open && "rotate-90 md:rotate-0")} />
      </button>

      {open && (
        <section
          aria-label="Proposed next"
          data-testid="proposed-panel"
          className="border-b border-border bg-background md:fixed md:bottom-0 md:left-[380px] md:right-0 md:top-16 md:z-10 md:overflow-y-auto md:border-b-0"
        >
          <div className="space-y-3 border-b border-border px-4 py-4 md:sticky md:top-0 md:z-10 md:bg-background">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className={OVERLINE}>Proposed next</p>
                <p className="mt-1 text-base font-semibold tabular-nums" data-testid="proposed-counts" aria-live="polite">
                  {countsLine(counts)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {counts.newProps} of the props are new builds, {counts.prop - counts.newProps} reuse one · {counts.none} get nothing ·
                  pool of {rows.length}, fetched {fetchedOn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close proposed list"
                className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-2">
              <Group label="Min votes">
                {VOTE_PRESETS.map((v) => (
                  <Chip key={v} on={filter.minVotes === v} onClick={() => set({ minVotes: v })}>
                    {v === 0 ? "Any" : `${v / 1000}k+`}
                  </Chip>
                ))}
                <Chip
                  on={filter.keepPopularAbove > 0}
                  onClick={() => set({ keepPopularAbove: filter.keepPopularAbove > 0 ? 0 : POPULAR_RESCUE })}
                >
                  Keep popular new titles (pop {POPULAR_RESCUE}+)
                </Chip>
              </Group>
              <Group label="Sort">
                {(["votes", "popularity", "release"] as const).map((s) => (
                  <Chip key={s} on={filter.sort === s} onClick={() => set({ sort: s })}>
                    {s === "votes" ? "Votes" : s === "popularity" ? "Popularity" : "Release"}
                  </Chip>
                ))}
              </Group>
              <Group label="Type">
                {(["all", "movie", "tv"] as const).map((t) => (
                  <Chip key={t} on={filter.type === t} onClick={() => set({ type: t })}>
                    {t === "all" ? "All" : t === "movie" ? "Movies" : "Series"}
                  </Chip>
                ))}
              </Group>
              <Group label="Kind">
                {(["all", "prop", "atmosphere", "none", "wait"] as const).map((k) => (
                  <Chip key={k} on={filter.kind === k} onClick={() => set({ kind: k })}>
                    {k === "all" ? "All" : KIND_LABEL[k]}
                  </Chip>
                ))}
              </Group>
              <Group label="Show">
                <Chip on={filter.releasedOnly} onClick={() => set({ releasedOnly: !filter.releasedOnly })}>
                  Released only
                </Chip>
                <Chip on={filter.hideDone} onClick={() => set({ hideDone: !filter.hideDone })}>
                  Hide done
                </Chip>
              </Group>
            </div>
          </div>
          {shown.length === 0 ? (
            <p className="px-4 py-8 text-sm text-muted-foreground">No title passes these filters.</p>
          ) : (
            <ul className="divide-y divide-border">
              {shown.map((r) => (
                <CandidateItem key={r.key} r={r} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
