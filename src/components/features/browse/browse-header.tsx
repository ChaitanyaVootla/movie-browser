"use client";

import {
  CalendarClock,
  Clapperboard,
  Flame,
  Gem,
  Layers,
  Radio,
  Sparkles,
  Timer,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import { MediaTypeToggle } from "@/components/features/discover/media-type-toggle";
import { SortSelect } from "@/components/features/discover/sort-select";
import { cn } from "@/lib/utils";
import { ViewMenu, ViewSwitch } from "./view-switch";
import type { FilterChip as Chip } from "@/lib/browse/describe";
import { applyLens, type Lens } from "@/lib/browse/lenses";
import { DEFAULT_SORT, clean, type BrowseParams } from "@/lib/browse/state";

const LENS_ICON: Record<string, LucideIcon> = {
  popular: Flame,
  top: Trophy,
  gems: Gem,
  new: Sparkles,
  soon: CalendarClock,
  classics: Clapperboard,
  short: Timer,
  airing: Radio,
  mini: Layers,
};

/** TMDB stops counting discover results at 20,000 (it reports 20,001). */
export function formatTitleCount(n: number): string {
  if (n >= 20000) return "20,000+ titles";
  return `${n.toLocaleString("en-US")} ${n === 1 ? "title" : "titles"}`;
}

export function BrowseHeader({
  title,
  params,
  onChange,
  onMediaChange,
  totalResults,
  counting,
  lenses,
  activeLensKey,
  chips,
  onClearAll,
}: {
  title: string;
  params: BrowseParams;
  onChange: (next: BrowseParams) => void;
  onMediaChange: (media: "movie" | "tv") => void;
  totalResults: number;
  /** The count belongs to the previous filters while the new ones load. */
  counting: boolean;
  lenses: Lens[];
  activeLensKey: string | null;
  chips: Chip[];
  onClearAll: () => void;
}) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 w-full md:w-auto">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight line-clamp-2">{title}</h1>
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {counting ? "Counting…" : totalResults > 0 ? formatTitleCount(totalResults) : " "}
            </p>
            {/* Phones: sort and view sit with the count; the sticky bar holds type + filters. */}
            <div className="flex items-center md:hidden">
              <SortSelect
                value={params.sort_by || DEFAULT_SORT}
                onChange={(sort_by) => onChange(clean({ ...params, sort_by }))}
                mediaType={params.media_type}
                className="data-[size=default]:h-10 w-auto gap-1 border-0 bg-transparent px-2 text-sm font-medium dark:bg-transparent"
              />
              <ViewMenu />
            </div>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <ViewSwitch />
          <MediaTypeToggle value={params.media_type} onChange={onMediaChange} />
          <SortSelect
            value={params.sort_by || DEFAULT_SORT}
            onChange={(sort_by) => onChange(clean({ ...params, sort_by }))}
            mediaType={params.media_type}
            className="w-44"
          />
        </div>
      </div>

      <nav aria-label="Quick picks">
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {lenses.map((lens) => {
            const Icon = LENS_ICON[lens.key] ?? Flame;
            const on = lens.key === activeLensKey;
            return (
              <li key={lens.key} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(applyLens(params, lens))}
                  className={cn(
                    "inline-flex min-h-10 md:min-h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on
                      ? "bg-brand/15 text-brand ring-1 ring-brand/40"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {lens.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="sr-only">Active filters:</span>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => onChange(chip.remove(params))}
              aria-label={`Remove filter: ${chip.label}`}
              className="group inline-flex min-h-10 md:min-h-8 items-center gap-1.5 rounded-full bg-card pl-3 pr-2 text-xs font-medium text-foreground ring-1 ring-border hover:ring-brand/40"
            >
              {chip.label}
              <X className="size-3.5 text-muted-foreground group-hover:text-brand" aria-hidden />
            </button>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              onClick={onClearAll}
              className="min-h-10 md:min-h-8 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </header>
  );
}
