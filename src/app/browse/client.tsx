"use client";

import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DiscoverGrid } from "@/components/features/discover/discover-grid";
import { MediaTypeToggle } from "@/components/features/discover/media-type-toggle";
import {
  discoverParamsKey,
  useDiscoverPages,
  type DiscoverQueryParams,
} from "@/components/features/discover/use-discover-pages";
import { BrowseHeader } from "@/components/features/browse/browse-header";
import { FilterPanel } from "@/components/features/browse/filter-panel";
import { MobileFilters } from "@/components/features/browse/mobile-filters";
import { useBrowseOptions } from "@/components/features/browse/use-browse-options";
import { useBrowseView } from "@/components/features/browse/view-switch";
import { DetailsListSkeleton } from "@/components/features/browse/details-skeleton";
import { browseParamsFromSearch, buildBrowseUrl } from "@/lib/discover";
import { browseTitle, filterChips, EMPTY_NAMES, type BrowseNames } from "@/lib/browse/describe";
import { activeLens, lensesFor } from "@/lib/browse/lenses";
import {
  activeFilterCount,
  clean,
  clearFilters,
  switchMediaType,
  toIds,
  type BrowseParams,
} from "@/lib/browse/state";
import { STICKY_BAR, STICKY_BAR_SAFE_AREA } from "@/lib/design";
import { useAnalytics } from "@/hooks/use-analytics";
import { useToday } from "@/hooks/use-today";
import { useUserStore, selectCountryOverride } from "@/stores/user";
import { FALLBACK_COUNTRY } from "@/components/features/layout/country-selector";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/types";
import { getBrowseNames } from "@/server/actions/browse";

interface BrowseClientProps {
  /** The params the server rendered `initialResults` for (the defaults). */
  initialParams: DiscoverQueryParams;
  initialResults: MediaItem[];
  totalPages: number;
  totalResults: number;
  /** The server's render day, so quick-pick dates agree at hydration. */
  ssrDay: string;
}

/**
 * Push (or replace) a browse URL WITHOUT a server round-trip. Next's router
 * integrates native history calls (useSearchParams updates; Back/Forward
 * restores the entry from its cache), and the grid fetches through the query
 * cache — so a filter change costs one discover call, not an RSC render plus a
 * duplicate client call. When the current entry is a `useHistoryDismiss`
 * overlay entry (mobile filters drawer open), REPLACE it: the drawer is closing
 * anyway, and pushing on top would leave a dead same-URL entry behind.
 */
function navigateBrowse(url: string) {
  const state = window.history.state as { __overlay?: unknown } | null;
  if (state && typeof state.__overlay === "number") {
    window.history.replaceState(null, "", url);
  } else {
    window.history.pushState(null, "", url);
  }
}

/** Same request AND same client-side library filters. */
function sameBrowseParams(a: DiscoverQueryParams, b: DiscoverQueryParams): boolean {
  return (
    discoverParamsKey(a) === discoverParamsKey(b) &&
    Boolean(a.hideWatched) === Boolean(b.hideWatched) &&
    Boolean(a.hideWatchlist) === Boolean(b.hideWatchlist) &&
    Boolean(a.hideDisliked) === Boolean(b.hideDisliked)
  );
}

/** Reports the URL's query string; isolated so only it bails out of static rendering. */
function BrowseUrlSync({ onKey }: { onKey: (key: string) => void }) {
  const key = useSearchParams().toString();
  useEffect(() => onKey(key), [key, onKey]);
  return null;
}

function mergeNames(base: BrowseNames, patch: Partial<BrowseNames>): BrowseNames {
  const next = { ...base };
  for (const key of Object.keys(patch) as (keyof BrowseNames)[]) {
    next[key] = { ...base[key], ...patch[key] };
  }
  return next;
}

/** Ids in the filters whose names we have not learnt yet. */
function missingNames(params: BrowseParams, names: BrowseNames) {
  const miss = (ids: number[], map: Record<number, string>) => ids.filter((id) => !map[id]);
  return {
    keywords: miss(toIds(params.with_keywords), names.keywords),
    companies: miss(params.with_companies ?? [], names.companies),
    networks: miss(params.with_networks ?? [], names.networks),
    cast: miss(params.with_cast ?? [], names.cast),
    crew: miss(params.with_crew ?? [], names.crew),
  };
}

/** The detailed list is lazy: only viewers who pick it download it. */
const DetailsList = dynamic(
  () => import("@/components/features/browse/details-list").then((m) => m.DetailsList),
  { ssr: false, loading: () => <DetailsListSkeleton /> }
);

export function BrowseClient({
  initialParams,
  initialResults,
  totalPages,
  totalResults,
  ssrDay,
}: BrowseClientProps) {
  // The page HTML is a filter-agnostic ISR shell (see page.tsx), so the first
  // render — server AND hydration — uses the default params. The real URL is
  // read by <BrowseUrlSync> right after mount.
  const [url, setUrl] = useState<{ key: string; synced: boolean }>({ key: "", synced: false });
  const onUrlKey = useCallback((key: string) => setUrl({ key, synced: true }), []);

  // The URL is the source of truth; `params` is an optimistic mirror so the
  // panel and chips update on click.
  const [params, setParams] = useState<BrowseParams>(() =>
    browseParamsFromSearch(new URLSearchParams(url.key))
  );
  // Follow the URL (first sync, Back/Forward) by adjusting state during render.
  const [syncedKey, setSyncedKey] = useState(url.key);
  if (syncedKey !== url.key) {
    setSyncedKey(url.key);
    const fromUrl = browseParamsFromSearch(new URLSearchParams(url.key));
    if (!sameBrowseParams(params, fromUrl)) setParams(fromUrl);
  }

  // Services are listed for the viewer's region (geo-detected or picked in the
  // navbar), unless the URL pins one.
  const countryOverride = useUserStore(selectCountryOverride);
  const [regionPick, setRegionPick] = useState<string | null>(null);
  const region = params.watch_region ?? regionPick ?? countryOverride ?? FALLBACK_COUNTRY;
  const { data: options } = useBrowseOptions(params.media_type, region);
  const [view] = useBrowseView();

  // Names learnt from searches and lookups, plus the ones that come with the
  // logos (services, studios, networks).
  const [learnt, setLearnt] = useState<BrowseNames>(EMPTY_NAMES);
  const addNames = useCallback((patch: Partial<BrowseNames>) => {
    setLearnt((prev) => mergeNames(prev, patch));
  }, []);
  const names = useMemo(() => {
    if (!options) return learnt;
    const map = (list: { id: number; name: string }[]) =>
      Object.fromEntries(list.map((x) => [x.id, x.name])) as Record<number, string>;
    return mergeNames(learnt, {
      providers: map(options.providers),
      ...(params.media_type === "tv"
        ? { networks: map(options.makers) }
        : { companies: map(options.makers) }),
    });
  }, [learnt, options, params.media_type]);

  // A shared URL carries ids only: look up the names its chips and title need.
  const requested = useRef(new Set<string>());
  useEffect(() => {
    const miss = missingNames(params, names);
    const fresh = Object.fromEntries(
      Object.entries(miss).map(([k, ids]) => [
        k,
        ids.filter((id) => !requested.current.has(`${k}:${id}`)),
      ])
    ) as typeof miss;
    if (Object.values(fresh).every((ids) => ids.length === 0)) return;
    for (const [k, ids] of Object.entries(fresh))
      ids.forEach((id) => requested.current.add(`${k}:${id}`));
    void getBrowseNames(fresh).then((found) => addNames(found));
  }, [params, names, addNames]);

  const { trackFilterApply } = useAnalytics();
  const trackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(trackTimer.current), []);

  const handleChange = useCallback(
    (next: BrowseParams) => {
      const cleaned = clean(next);
      // Leave an unchanged drawer entry for useHistoryDismiss to unwind.
      if (sameBrowseParams(clean(params), cleaned)) return;
      setParams(cleaned);
      navigateBrowse(buildBrowseUrl(cleaned));
      clearTimeout(trackTimer.current);
      trackTimer.current = setTimeout(() => trackFilterApply({ ...cleaned }), 1000);
    },
    [params, trackFilterApply]
  );
  const changeMedia = useCallback(
    (media: "movie" | "tv") => handleChange(switchMediaType(params, media)),
    [handleChange, params]
  );

  // Header count shares the grid's query (same key → same cache entry).
  const initialMatches = discoverParamsKey(initialParams) === discoverParamsKey(params);
  const {
    totalResults: currentTotal,
    isPlaceholder,
    isInitialLoading,
  } = useDiscoverPages(
    params,
    initialMatches ? { results: initialResults, totalPages, totalResults } : undefined
  );

  const today = useToday(ssrDay) ?? ssrDay;
  const lenses = useMemo(() => lensesFor(params.media_type, today), [params.media_type, today]);
  const lens = activeLens(params, lenses);
  const title = lens ? lens.title : browseTitle(params, names, today);
  const chips = filterChips(params, names, today);
  const clearAll = () => handleChange(clearFilters(params));

  const panelProps = {
    region,
    onRegionChange: setRegionPick,
    options,
    names,
    onNames: addNames,
    // Upcoming titles are listed a couple of years ahead.
    maxYear: Number(today.slice(0, 4)) + 2,
  };

  return (
    <div className="min-h-screen md:pt-16">
      <Suspense fallback={null}>
        <BrowseUrlSync onKey={onUrlKey} />
      </Suspense>

      {/* Phones: type, sort and filters in one sticky bar */}
      <div className={cn("md:hidden", STICKY_BAR, "px-4 py-2", STICKY_BAR_SAFE_AREA)}>
        <div className="flex items-center gap-2">
          <MediaTypeToggle value={params.media_type} onChange={changeMedia} />
          <div className="flex-1" />
          <MobileFilters params={params} onApply={handleChange} {...panelProps} />
        </div>
      </div>

      <div className="flex">
        <aside
          aria-label="Filters"
          className="hidden md:block md:w-72 lg:w-80 shrink-0 border-r sticky top-16 self-start h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between bg-background/95 px-5 py-3 backdrop-blur-sm border-b">
            <p className="text-sm font-semibold">
              Filters
              {activeFilterCount(params) > 0 && (
                <span className="ml-2 text-xs font-medium text-brand">
                  {activeFilterCount(params)} on
                </span>
              )}
            </p>
            {activeFilterCount(params) > 0 && (
              <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={clearAll}>
                Clear all
              </Button>
            )}
          </div>
          <div className="px-5">
            <FilterPanel params={params} onChange={handleChange} {...panelProps} />
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-4 md:px-6 lg:px-8 pt-4 md:pt-6 pb-12 space-y-6">
          <BrowseHeader
            title={title}
            params={params}
            onChange={handleChange}
            onMediaChange={changeMedia}
            totalResults={currentTotal}
            counting={isPlaceholder || isInitialLoading}
            lenses={lenses}
            activeLensKey={lens?.key ?? null}
            chips={chips}
            onClearAll={clearAll}
          />
          <DiscoverGrid
            restoreReady={url.synced}
            initialParams={initialParams}
            initialResults={initialResults}
            totalPages={totalPages}
            totalResults={totalResults}
            params={params}
            showCount={false}
            infiniteScroll
            {...(view === "details"
              ? {
                  renderResults: (items: MediaItem[]) => (
                    <DetailsList items={items} region={region} ssrDay={ssrDay} />
                  ),
                  loadingSkeleton: <DetailsListSkeleton />,
                }
              : {})}
            emptyAction={
              activeFilterCount(params) > 0 ? (
                <Button variant="outline" onClick={clearAll}>
                  Clear all filters
                </Button>
              ) : undefined
            }
          />
        </main>
      </div>
    </div>
  );
}
