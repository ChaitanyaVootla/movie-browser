"use client";

import { useState } from "react";
import { isSeenHref } from "@/lib/features/seen";
import { formatRuntime } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { useViewerLibrary } from "../../spotlight/viewer-state";
import styles from "./guide.module.css";

export interface MarathonEntry {
  key: string;
  /** Site path: how the viewer's watched titles are matched. */
  href: string;
  title: string;
  releaseYear: number;
  runtime: number;
  essential: boolean;
  isMovie: boolean;
}

type Scope = "essentials" | "films" | "everything";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "essentials", label: "Essentials" },
  { key: "films", label: "Every film" },
  { key: "everything", label: "Everything" },
];

const BREAKS = [0, 10, 20];

/** Shown once the viewer has seen something in the chosen scope. */
const SEEN_OPTIONS = [
  { skip: false, label: "Keep" },
  { skip: true, label: "Skip" },
];

function clock(totalMinutes: number): { time: string; dayOffset: number } {
  const dayOffset = Math.floor(totalMinutes / 1440);
  const minutes = ((totalMinutes % 1440) + 1440) % 1440;
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { time: `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`, dayOffset };
}

function dayLabel(offset: number): string {
  if (offset === 0) return "the same day";
  if (offset === 1) return "the next day";
  return `${offset} days later`;
}

export function Marathon({ entries }: { entries: MarathonEntry[] }) {
  const [scope, setScope] = useState<Scope>("essentials");
  const [start, setStart] = useState("18:00");
  const [breakMinutes, setBreakMinutes] = useState(10);
  const [skipSeen, setSkipSeen] = useState(false);
  // Null until the user store hydrates: the server HTML has no viewer in it.
  const library = useViewerLibrary();

  const inScope = entries.filter((entry) =>
    scope === "essentials" ? entry.essential : scope === "films" ? entry.isMovie : true
  );
  const seenInScope = library ? inScope.filter((entry) => isSeenHref(entry.href, library)).length : 0;
  const picked =
    skipSeen && library && seenInScope > 0
      ? inScope.filter((entry) => !isSeenHref(entry.href, library))
      : inScope;
  const watching = picked.reduce((sum, entry) => sum + entry.runtime, 0);
  const breaks = Math.max(0, picked.length - 1) * breakMinutes;

  const [startHour, startMinute] = start.split(":").map(Number);
  const startMinutes = (startHour || 0) * 60 + (startMinute || 0);
  const finish = clock(startMinutes + watching + breaks);

  const blocks = picked.map((entry, index) => {
    const elapsed = picked
      .slice(0, index)
      .reduce((sum, earlier) => sum + earlier.runtime + breakMinutes, 0);
    return { ...entry, begins: clock(startMinutes + elapsed).time };
  });

  const segment =
    "min-h-10 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm";

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-10">
      <div className="space-y-4">
        <div role="radiogroup" aria-label="What to include" className="flex rounded-full bg-muted p-1">
          {SCOPES.map((option) => (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={scope === option.key}
              onClick={() => setScope(option.key)}
              className={cn(
                segment,
                "flex-1",
                scope === option.key
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {seenInScope > 0 && (
          <div className="flex items-center justify-between gap-4" data-viewer-skip-seen="">
            <span id="marathon-seen" className="text-sm font-medium">
              You have seen {seenInScope}
            </span>
            <div role="radiogroup" aria-labelledby="marathon-seen" className="flex rounded-full bg-muted p-1">
              {SEEN_OPTIONS.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={skipSeen === option.skip}
                  onClick={() => setSkipSeen(option.skip)}
                  className={cn(
                    segment,
                    "min-w-14",
                    skipSeen === option.skip
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="marathon-start" className="text-sm font-medium">
            Start at
          </label>
          <input
            id="marathon-start"
            type="time"
            value={start}
            onChange={(event) => setStart(event.target.value || "18:00")}
            className="min-h-10 rounded-md border border-border bg-muted px-3 text-sm font-medium text-foreground [color-scheme:dark] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <span id="marathon-breaks" className="text-sm font-medium">
            Break between titles
          </span>
          <div role="radiogroup" aria-labelledby="marathon-breaks" className="flex rounded-full bg-muted p-1">
            {BREAKS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                role="radio"
                aria-checked={breakMinutes === minutes}
                onClick={() => setBreakMinutes(minutes)}
                className={cn(
                  segment,
                  "min-w-12",
                  breakMinutes === minutes
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {minutes === 0 ? "None" : `${minutes}m`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4" aria-live="polite">
        <p>
          <span
            className={cn(
              styles.marathonTotal,
              "block text-5xl leading-none tabular-nums sm:text-6xl lg:text-7xl"
            )}
          >
            {formatRuntime(watching)}
          </span>
          <span className="mt-2 block text-sm text-muted-foreground">
            {picked.length} {picked.length === 1 ? "title" : "titles"}. Start at {clock(startMinutes).time}{" "}
            and you finish at <span className="font-semibold text-foreground">{finish.time}</span>{" "}
            {dayLabel(finish.dayOffset)}.
          </span>
        </p>

        <div className={cn(styles.schedule, "rounded-lg")} aria-hidden="true">
          {blocks.map((block) => (
            <div key={block.key} className={styles.scheduleBlock} style={{ flexGrow: block.runtime }} />
          ))}
        </div>

        <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {blocks.map((block) => (
            <li key={block.key} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {block.title} <span className="text-muted-foreground">({block.releaseYear})</span>
              </span>
              <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                {block.begins}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
