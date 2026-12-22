"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Film, Tv, User, Search, Loader2, SlidersHorizontal, X, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAX_SEARCH_QUERY_LENGTH, MOVIE_GENRES, TV_GENRES } from "@/lib/constants";
import { enhancedSearch } from "@/server/actions/search";
import { useScrollRestorationGate } from "@/components/features/layout/scroll-restoration";
import { pickParam } from "@/lib/url-state";
import { FILTER_TYPES, type FilterType, type SearchFilters } from "./_components/search-types";
import { ResultsSkeleton, SearchResults } from "./_components/result-cards";
import type { HybridSearchResult } from "@/lib/search/hybrid";

interface SearchClientProps {
  initialQuery: string;
}

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

// Genre options for filter
const GENRE_OPTIONS = Object.entries({ ...MOVIE_GENRES, ...TV_GENRES })
  .map(([id, name]) => ({
    id: parseInt(id),
    name,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export function SearchClient({ initialQuery }: SearchClientProps) {
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(initialQuery);
  // Type tab is URL-driven too (it was written to ?type= but never read back,
  // so Back from a result always reset it to "All").
  const [type, setType] = React.useState<FilterType>(() =>
    searchParams.get("semantic") === "1" && searchParams.get("type") === "person"
      ? "all"
      : pickParam(searchParams.get("type"), FILTER_TYPES, "all")
  );
  const [filters, setFilters] = React.useState<SearchFilters>({});
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [semantic, setSemantic] = React.useState(() => searchParams.get("semantic") === "1");
  const input = React.useRef<HTMLInputElement>(null);
  const debounced = useDebounce(query.trim(), 350);
  const term = semantic ? query.trim() : debounced;
  const pendingEdit = !semantic && term !== query.trim();
  const valid = term.length >= (semantic ? 4 : 1) && term.length <= MAX_SEARCH_QUERY_LENGTH;
  // A description in a URL is a draft. Only form submission starts paid work.
  // A disabled query can still restore cached results on Back.
  const searchResult = useQuery({
    queryKey: ["search-page", term, semantic],
    queryFn: () => enhancedSearch({ query: term, page: 1, semantic }),
    enabled: !semantic && valid && !pendingEdit,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });
  const data = valid && !pendingEdit ? searchResult.data : undefined;
  const isLoading = Boolean(query.trim()) && (pendingEdit || searchResult.isFetching);
  useScrollRestorationGate(!isLoading);
  const results: HybridSearchResult[] = React.useMemo(() => data?.results ?? [], [data]);

  React.useEffect(() => {
    const params = new URLSearchParams();
    if (debounced) params.set("q", debounced);
    if (type !== "all") params.set("type", type);
    if (semantic) params.set("semantic", "1");
    const qs = params.toString();
    if (qs !== window.location.search.slice(1))
      window.history.replaceState(null, "", qs ? "/search?" + qs : "/search");
  }, [debounced, type, semantic]);

  // The All badge counts matches before narrowing to the current tab.
  const allMatches = React.useMemo(() => {
    if (!results.length) return [];

    let filtered = results;

    // Filter by genre
    if (filters.genres?.length) {
      filtered = filtered.filter((r) => {
        const genres = r.genres || [];
        return filters.genres!.some((g) => genres.includes(MOVIE_GENRES[g] ?? TV_GENRES[g]));
      });
    }

    // Filter by year range
    if (filters.yearRange) {
      const [startYear, endYear] = filters.yearRange;
      filtered = filtered.filter((r) => {
        if (!r.year) return false;
        const year = parseInt(r.year);
        return year >= startYear && year <= endYear;
      });
    }

    // Filter by rating
    if (filters.minRating) {
      filtered = filtered.filter((r) => {
        return (r.voteAverage || 0) >= filters.minRating!;
      });
    }

    return filtered;
  }, [results, filters]);
  const filteredResults =
    type === "all" ? allMatches : allMatches.filter((r) => r.mediaType === type);

  function toggleGenre(id: number) {
    setFilters((prev) => {
      const current = prev.genres ?? [];
      const genres = current.includes(id) ? current.filter((g) => g !== id) : [...current, id];
      return { ...prev, genres: genres.length ? genres : undefined };
    });
  }

  const activeFilters = (filters.genres ?? []).map((id) => ({
    label: MOVIE_GENRES[id] ?? TV_GENRES[id],
    remove: () => toggleGenre(id),
  }));
  if (filters.yearRange) {
    const [start] = filters.yearRange;
    activeFilters.push({
      label: start === 1800 ? "1970s & earlier" : `${start}s`,
      remove: () => setFilters((prev) => ({ ...prev, yearRange: undefined })),
    });
  }
  if (filters.minRating) {
    activeFilters.push({
      label: `Rating ${filters.minRating}+`,
      remove: () => setFilters((prev) => ({ ...prev, minRating: undefined })),
    });
  }

  function switchMode(describe: boolean) {
    setSemantic(describe);
    setFilters({});
    setFiltersOpen(false);
    setType("all");
    input.current?.focus();
  }

  const issue = searchResult.isError ? "unavailable" : data?.issue;
  const examples = semantic
    ? ["Movies like Arrival", "Korean crime thrillers", "A small town caught in a time loop"]
    : ["Dune", "Severance", "Michelle Yeoh"];

  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-4">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Search</h2>
        <div role="group" aria-label="Search mode" className="inline-flex rounded-lg bg-muted p-1">
          {[false, true].map((describe) => (
            <Button
              key={String(describe)}
              type="button"
              size="sm"
              variant={semantic === describe ? "secondary" : "ghost"}
              className={
                semantic === describe
                  ? "min-h-10 bg-background shadow-sm"
                  : "min-h-10 text-muted-foreground"
              }
              aria-pressed={semantic === describe}
              onClick={() => switchMode(describe)}
            >
              {describe ? <Sparkles /> : <Search />}
              {describe ? "Describe a story" : "Titles & people"}
            </Button>
          ))}
        </div>
        <form
          role="search"
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid && !isLoading && (semantic || issue)) void searchResult.refetch();
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={input}
              type="search"
              autoFocus
              maxLength={MAX_SEARCH_QUERY_LENGTH}
              aria-label={semantic ? "Describe a movie or show" : "Search titles and people"}
              placeholder={semantic ? "Plot, mood or a similar title" : "Movie, series or person"}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-12 pl-10 text-base"
            />
          </div>
          {semantic && (
            <Button type="submit" disabled={!valid || isLoading} className="h-12">
              {isLoading && <Loader2 className="animate-spin" />}Find
            </Button>
          )}
        </form>
        {semantic && (
          <p className="text-sm text-muted-foreground">
            Search by plot, mood or a similar title. AI runs only when you select Find.
          </p>
        )}
        {(!query.trim() || (semantic && !data && !isLoading && !issue)) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Try</span>
            {examples.map((text) => (
              <Button
                key={text}
                variant="outline"
                size="sm"
                className="min-h-10 rounded-full"
                onClick={() => {
                  setQuery(text);
                  input.current?.focus();
                }}
              >
                {text}
              </Button>
            ))}
          </div>
        )}
        {/* Filters (collapsible) */}
        {results.length > 0 && (
          <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
            <div className="flex flex-wrap items-center gap-2">
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="min-h-10 gap-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                  {filtersOpen && activeFilters.length > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {activeFilters.length}
                    </Badge>
                  )}
                </Button>
              </CollapsibleTrigger>
              {!filtersOpen &&
                activeFilters.map(({ label, remove }) => (
                  <Button
                    key={label}
                    variant="secondary"
                    size="sm"
                    className="min-h-10 gap-1 rounded-full text-xs"
                    aria-label={`Remove ${label} filter`}
                    onClick={remove}
                  >
                    {label}
                    <X className="size-3" />
                  </Button>
                ))}
              {activeFilters.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters({})}
                  className="min-h-10 gap-1 text-muted-foreground"
                >
                  <X className="h-3 w-3" />
                  Clear all
                </Button>
              )}
            </div>
            <CollapsibleContent className="pt-4">
              <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
                {/* Genre Filter */}
                <fieldset className="min-w-0 space-y-2">
                  <legend className="text-sm font-medium">Genres</legend>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {GENRE_OPTIONS.map((genre) => (
                      <Button
                        size="sm"
                        type="button"
                        aria-pressed={filters.genres?.includes(genre.id) ?? false}
                        key={genre.id}
                        variant={filters.genres?.includes(genre.id) ? "default" : "outline"}
                        className="min-h-10 rounded-full text-xs"
                        onClick={() => toggleGenre(genre.id)}
                      >
                        {genre.name}
                      </Button>
                    ))}
                  </div>
                </fieldset>

                {/* Year Range Filter */}
                <div className="space-y-2">
                  <label htmlFor="search-year" className="text-sm font-medium">
                    Year Range
                  </label>
                  <Select
                    value={
                      filters.yearRange ? `${filters.yearRange[0]}-${filters.yearRange[1]}` : "all"
                    }
                    onValueChange={(value) => {
                      if (value === "all") {
                        setFilters((prev) => ({ ...prev, yearRange: undefined }));
                      } else {
                        const [start, end] = value.split("-").map(Number);
                        setFilters((prev) => ({ ...prev, yearRange: [start, end] }));
                      }
                    }}
                  >
                    <SelectTrigger id="search-year" className="min-h-10 w-full">
                      <SelectValue placeholder="All years" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All years</SelectItem>
                      <SelectItem value="2020-2029">2020s</SelectItem>
                      <SelectItem value="2010-2019">2010s</SelectItem>
                      <SelectItem value="2000-2009">2000s</SelectItem>
                      <SelectItem value="1990-1999">1990s</SelectItem>
                      <SelectItem value="1980-1989">1980s</SelectItem>
                      <SelectItem value="1800-1979">1970s & earlier</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Rating Filter */}
                <div className="space-y-2">
                  <label htmlFor="search-rating" className="text-sm font-medium">
                    Minimum Rating
                  </label>
                  <Select
                    value={filters.minRating?.toString() || "any"}
                    onValueChange={(value) => {
                      if (value === "any") {
                        setFilters((prev) => ({ ...prev, minRating: undefined }));
                      } else {
                        setFilters((prev) => ({ ...prev, minRating: parseFloat(value) }));
                      }
                    }}
                  >
                    <SelectTrigger id="search-rating" className="min-h-10 w-full">
                      <SelectValue placeholder="Any rating" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any rating</SelectItem>
                      <SelectItem value="8">8+ (Excellent)</SelectItem>
                      <SelectItem value="7">7+ (Good)</SelectItem>
                      <SelectItem value="6">6+ (Above Average)</SelectItem>
                      <SelectItem value="5">5+ (Average)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Filter Tabs */}
        {results.length > 0 && (
          <Tabs value={type} onValueChange={(v) => setType(v as FilterType)}>
            <TabsList className="flex h-auto w-full sm:w-auto sm:inline-flex">
              <TabsTrigger value="all" className="min-h-10 gap-2">
                All
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                  {allMatches.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="movie" className="min-h-10 gap-2">
                <Film className="h-4 w-4 hidden sm:inline" />
                Movies
              </TabsTrigger>
              <TabsTrigger value="series" className="min-h-10 gap-2">
                <Tv className="h-4 w-4 hidden sm:inline" />
                TV
              </TabsTrigger>
              {!semantic && (
                <TabsTrigger value="person" className="min-h-10 gap-2">
                  <User className="h-4 w-4 hidden sm:inline" />
                  People
                </TabsTrigger>
              )}
            </TabsList>
          </Tabs>
        )}
      </div>

      <div role="status" className="sr-only">
        {isLoading ? "Searching" : data && !issue ? filteredResults.length + " results" : ""}
      </div>
      {isLoading ? (
        <ResultsSkeleton />
      ) : issue ? (
        <div role="alert" className="space-y-3">
          <p>
            {issue === "limited"
              ? "Search is busy. Try again later."
              : "Search is temporarily unavailable."}
          </p>
          {semantic ? (
            <Button variant="outline" onClick={() => switchMode(false)}>
              Search titles instead
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void searchResult.refetch()}>
              Try again
            </Button>
          )}
        </div>
      ) : filteredResults.length ? (
        <SearchResults results={filteredResults} />
      ) : data ? (
        <div className="space-y-3">
          <p>
            {results.length ? "No matches with these filters." : "No matches for “" + term + "”."}
          </p>
          {results.length ? (
            <Button
              variant="outline"
              onClick={() => {
                setFilters({});
                setType("all");
              }}
            >
              Show all results
            </Button>
          ) : (
            <Button variant="outline" onClick={() => switchMode(!semantic)}>
              {semantic ? "Search titles instead" : "Try as a description"}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
