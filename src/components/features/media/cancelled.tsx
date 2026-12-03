"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Ban } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MAX_STATUS_IDS,
  cancelledLabel,
  canonicalIds,
  type CancelledMap,
} from "@/lib/series-status";

/**
 * Cancelled series: one loud tell, so nobody spends long weighing a show that
 * stopped without its planned ending (owner, Dec 3 2026).
 *
 * - `CancelledLabel`: the hero and the title preview, where the series status is
 *   already known. Sits with the release pills, in solid red.
 * - `CancelledChip`: a card's top-left corner. Card lists carry no status, so
 *   `useSeriesCancelled(id)` asks `/series-status` in batches after mount: every
 *   card that mounts within one tick shares a request, results are kept for the
 *   page's life, and nothing is fetched on the server (the cached HTML never
 *   carries a chip; it appears after hydration, like the viewer's marks).
 */

const FLUSH_MS = 40;

/** id -> seasons (cancelled), or `false` (not cancelled, unknown, or the lookup failed). */
const known = new Map<number, number | null | false>();
const queued = new Set<number>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const listener of listeners) listener();
}

async function fetchBatch(ids: number[]) {
  let found: CancelledMap = {};
  try {
    const res = await fetch(`/series-status?ids=${canonicalIds(ids)}`);
    if (res.ok) found = (await res.json()) as CancelledMap;
  } catch {
    // No chip is the safe answer; do not retry within this page.
  }
  for (const id of ids) {
    const seasons = found[String(id)];
    known.set(id, seasons === undefined ? false : seasons);
  }
  notify();
}

function flush() {
  timer = null;
  const ids = [...queued].sort((a, b) => a - b);
  queued.clear();
  for (let i = 0; i < ids.length; i += MAX_STATUS_IDS) {
    void fetchBatch(ids.slice(i, i + MAX_STATUS_IDS));
  }
}

function request(id: number) {
  if (known.has(id) || queued.has(id)) return;
  queued.add(id);
  if (timer === null) timer = setTimeout(flush, FLUSH_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The seasons a cancelled series ran (null when unknown), `false` when it was not
 * cancelled, `undefined` while unknown (server, first render, in flight).
 * Pass `id = null` for anything that is not a series.
 */
export function useSeriesCancelled(id: number | null | undefined): number | null | false | undefined {
  const value = useSyncExternalStore(
    subscribe,
    () => (id ? known.get(id) : false),
    () => undefined
  );
  useEffect(() => {
    if (id) request(id);
  }, [id]);
  return value;
}

/** Test hook: forget everything between tests. */
export function __resetCancelledForTests() {
  known.clear();
  queued.clear();
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

/** Hero / preview label: "Cancelled after 2 seasons", solid red, with the stop glyph. */
export function CancelledLabel({
  seasons,
  size = "hero",
  className,
}: {
  seasons?: number | null;
  size?: "hero" | "compact";
  className?: string;
}) {
  return (
    <span
      data-testid="cancelled-label"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-destructive font-semibold text-white shadow-sm",
        size === "hero" ? "h-8 px-3 text-xs" : "h-6 px-2.5 text-xs",
        className
      )}
    >
      <Ban className={size === "hero" ? "h-3.5 w-3.5 shrink-0" : "h-3 w-3 shrink-0"} aria-hidden />
      {cancelledLabel(seasons)}
    </span>
  );
}

/**
 * A card's corner chip. Renders nothing until the lookup says the series was
 * cancelled. `seriesId` null (a film, a person) renders nothing and asks nothing.
 */
export function CancelledChip({ seriesId, className }: { seriesId: number | null; className?: string }) {
  const seasons = useSeriesCancelled(seriesId);
  if (seasons === undefined || seasons === false) return null;
  return (
    <span
      data-testid="cancelled-chip"
      title={cancelledLabel(seasons)}
      className={cn(
        "pointer-events-none absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-white shadow-sm",
        className
      )}
    >
      <Ban className="h-3 w-3 shrink-0" aria-hidden />
      <span className="sr-only">{cancelledLabel(seasons)}</span>
      <span aria-hidden>Cancelled</span>
    </span>
  );
}
