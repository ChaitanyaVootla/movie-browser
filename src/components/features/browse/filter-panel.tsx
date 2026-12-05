"use client";

/**
 * Every /browse filter, grouped. Used as the desktop sidebar (changes apply at
 * once) and inside the mobile drawer (changes apply on "Show N titles").
 */
import { useMemo, useState, type ReactNode } from "react";
import { getCode, getNames } from "country-list";
import { useSession } from "next-auth/react";
import { Eye, List, ThumbsDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableSelect } from "@/components/features/discover/multi-select-combobox";
import {
  PersonSearchCombobox,
  type PersonOption,
} from "@/components/features/discover/person-search-combobox";
import { MOVIE_GENRE_LIST, TV_GENRE_LIST } from "@/lib/discover";
import { ALL_LANGUAGES, POPULAR_COUNTRIES } from "@/lib/topics";
import {
  AVAILABILITY_CHOICES,
  DECADE_CHOICES,
  QUICK_LANGUAGES,
  SCORE_CHOICES,
  SERVICES_SHOWN,
  TV_STATUS_CHOICES,
  TV_TYPE_CHOICES,
  VOTE_CHOICES,
  certChoices,
  runtimeChoices,
} from "@/lib/browse/options";
import {
  clean,
  cycleGenre,
  dateWindow,
  decadeKey,
  genreState,
  runtimeKey,
  setRuntime,
  setYears,
  toCodes,
  toIds,
  toggleCode,
  toggleId,
  withRegion,
  yearRange,
  type BrowseParams,
} from "@/lib/browse/state";
import { countryName, languageName, yearsPhrase, type BrowseNames } from "@/lib/browse/describe";
import type { BrowseOptions } from "@/server/services/browse-options";
import { EntitySearch } from "./entity-search";
import {
  FilterChip,
  FilterSection,
  LogoGrid,
  ScaleSelect,
  SubLabel,
  TriStateChip,
  type LogoItem,
} from "./primitives";

export interface FilterPanelProps {
  params: BrowseParams;
  onChange: (next: BrowseParams) => void;
  /** Region the services list is for (the viewer's, until they pick another). */
  region: string;
  onRegionChange: (region: string) => void;
  options: BrowseOptions | undefined;
  names: BrowseNames;
  /** Names learnt from a pick (so chips and the title need no lookup). */
  onNames: (patch: Partial<BrowseNames>) => void;
}

const LANGUAGE_OPTIONS = ALL_LANGUAGES.map((l) => ({ value: l.iso_639_1, label: l.english_name }));

const COUNTRY_OPTIONS = (() => {
  const popular = POPULAR_COUNTRIES.map((c) => c.code);
  const rest = getNames()
    .map((n) => getCode(n))
    .filter((c): c is string => !!c && !popular.includes(c))
    .sort((a, b) => countryName(a).localeCompare(countryName(b)));
  return [...popular, ...rest].map((code) => ({
    value: code,
    label: countryName(code),
  }));
})();

function joinNames(ids: number[], names: Record<number, string>, noun: string): string | null {
  if (ids.length === 0) return null;
  const known = ids.map((id) => names[id]).filter(Boolean);
  if (known.length === ids.length && ids.length <= 2) return known.join(", ");
  return `${ids.length} ${noun}${ids.length === 1 ? "" : "s"}`;
}

export function FilterPanel(props: FilterPanelProps) {
  const { params, onChange } = props;
  const { status } = useSession();
  const media = params.media_type;
  const set = (patch: Partial<BrowseParams>) => onChange(clean({ ...params, ...patch }));

  return (
    <div className="pb-6">
      <ServicesSection {...props} />
      <GenresSection params={params} onChange={onChange} />
      <YearsSection params={params} onChange={onChange} />

      <FilterSection
        title="Rating"
        summary={
          [
            params["vote_average.gte"] ? `Score ${params["vote_average.gte"]}+` : null,
            params["vote_count.gte"]
              ? `${params["vote_count.gte"].toLocaleString("en-US")}+ votes`
              : null,
            params["vote_count.lte"]
              ? `under ${params["vote_count.lte"].toLocaleString("en-US")} votes`
              : null,
          ]
            .filter(Boolean)
            .join(", ") || null
        }
        onClear={() =>
          set({
            "vote_average.gte": undefined,
            "vote_count.gte": undefined,
            "vote_count.lte": undefined,
          })
        }
        defaultOpen
      >
        <SubLabel>Average score on TMDB</SubLabel>
        <ScaleSelect
          label="Minimum score"
          value={params["vote_average.gte"] ?? null}
          options={SCORE_CHOICES}
          onChange={(v) => set({ "vote_average.gte": v ?? undefined })}
        />
        <SubLabel>How many people rated it</SubLabel>
        <ScaleSelect
          label="Minimum votes"
          value={params["vote_count.gte"] ?? null}
          options={VOTE_CHOICES}
          onChange={(v) => set({ "vote_count.gte": v ?? undefined })}
        />
      </FilterSection>

      <FilterSection
        title={media === "tv" ? "Episode length" : "Length"}
        summary={runtimeChoices(media).find((c) => c.key === runtimeKey(params))?.label ?? null}
        onClear={() => onChange(setRuntime(params, null))}
      >
        <div className="flex flex-wrap gap-2">
          {runtimeChoices(media).map((c) => (
            <FilterChip
              key={c.key}
              selected={runtimeKey(params) === c.key}
              onClick={() =>
                onChange(setRuntime(params, runtimeKey(params) === c.key ? null : c.key))
              }
            >
              {c.label}
            </FilterChip>
          ))}
        </div>
      </FilterSection>

      <FilterSection
        title="Language and country"
        summary={
          [
            params.with_original_language ? languageName(params.with_original_language) : null,
            params.with_origin_country ? countryName(params.with_origin_country) : null,
          ]
            .filter(Boolean)
            .join(", ") || null
        }
        onClear={() => set({ with_original_language: undefined, with_origin_country: undefined })}
      >
        <SubLabel>Original language</SubLabel>
        <div className="flex flex-wrap gap-2">
          {QUICK_LANGUAGES.map((code) => (
            <FilterChip
              key={code}
              selected={params.with_original_language === code}
              onClick={() =>
                set({
                  with_original_language: params.with_original_language === code ? undefined : code,
                })
              }
            >
              {languageName(code)}
            </FilterChip>
          ))}
        </div>
        <SearchableSelect
          options={LANGUAGE_OPTIONS}
          value={params.with_original_language ?? ""}
          onChange={(v) => set({ with_original_language: v || undefined })}
          placeholder="All languages"
          searchPlaceholder="Search languages"
          emptyText="No language by that name."
          className="h-10 md:h-8"
        />
        <SubLabel>Made in</SubLabel>
        <SearchableSelect
          options={COUNTRY_OPTIONS}
          value={params.with_origin_country ?? ""}
          onChange={(v) => set({ with_origin_country: v || undefined })}
          placeholder="Any country"
          searchPlaceholder="Search countries"
          emptyText="No country by that name."
          className="h-10 md:h-8"
        />
      </FilterSection>

      {media === "tv" && (
        <FilterSection
          title="Status and format"
          summary={
            [...toCodes(params.with_status), ...toCodes(params.with_type)].length > 0
              ? [
                  ...toCodes(params.with_status).map(
                    (c) => TV_STATUS_CHOICES.find((s) => s.value === c)?.label
                  ),
                  ...toCodes(params.with_type).map(
                    (c) => TV_TYPE_CHOICES.find((s) => s.value === c)?.label
                  ),
                ].join(", ")
              : null
          }
          onClear={() => set({ with_status: undefined, with_type: undefined })}
        >
          <SubLabel>Status</SubLabel>
          <div className="flex flex-wrap gap-2">
            {TV_STATUS_CHOICES.map((c) => (
              <FilterChip
                key={c.value}
                selected={toCodes(params.with_status).includes(c.value)}
                onClick={() => set({ with_status: toggleCode(params.with_status, c.value) })}
              >
                {c.label}
              </FilterChip>
            ))}
          </div>
          <SubLabel>Format</SubLabel>
          <div className="flex flex-wrap gap-2">
            {TV_TYPE_CHOICES.map((c) => (
              <FilterChip
                key={c.value}
                selected={toCodes(params.with_type).includes(c.value)}
                onClick={() => set({ with_type: toggleCode(params.with_type, c.value) })}
              >
                {c.label}
              </FilterChip>
            ))}
          </div>
        </FilterSection>
      )}

      <FilterSection
        title="Age rating"
        summary={toCodes(params.certification).join(", ") || null}
        onClear={() => set({ certification: undefined })}
      >
        <SubLabel>US ratings. Pick any that suit.</SubLabel>
        <div className="flex flex-wrap gap-2">
          {certChoices(media).map((c) => (
            <FilterChip
              key={c.value}
              selected={toCodes(params.certification).includes(c.value)}
              onClick={() => set({ certification: toggleCode(params.certification, c.value) })}
            >
              {c.label}
            </FilterChip>
          ))}
        </div>
      </FilterSection>

      <MakersSection {...props} />

      <FilterSection
        title="Keywords"
        summary={joinNames(toIds(params.with_keywords), props.names.keywords, "keyword")}
        onClear={() => set({ with_keywords: undefined })}
      >
        <SubLabel>Themes and story elements, like “time travel” or “heist”.</SubLabel>
        <EntitySearch
          kind="keyword"
          selected={toIds(params.with_keywords)}
          names={props.names.keywords}
          buttonLabel="Add a keyword"
          placeholder="Search keywords"
          onAdd={(k) => {
            props.onNames({ keywords: { ...props.names.keywords, [k.id]: k.name } });
            set({ with_keywords: [...toIds(params.with_keywords), k.id] });
          }}
          onRemove={(id) =>
            set({ with_keywords: toIds(params.with_keywords).filter((k) => k !== id) })
          }
        />
      </FilterSection>

      <PeopleSection {...props} />

      {status === "authenticated" && (
        <FilterSection
          title="Your library"
          summary={
            [
              params.hideWatched && "watched",
              params.hideWatchlist && "watchlist",
              params.hideDisliked && "disliked",
            ]
              .filter(Boolean)
              .join(", ")
              ? `Hiding ${[
                  params.hideWatched && "watched",
                  params.hideWatchlist && "watchlist",
                  params.hideDisliked && "disliked",
                ]
                  .filter(Boolean)
                  .join(", ")}`
              : null
          }
          onClear={() =>
            set({ hideWatched: undefined, hideWatchlist: undefined, hideDisliked: undefined })
          }
        >
          {media === "movie" && (
            <LibrarySwitch
              id="hide-watched"
              icon={<Eye className="size-4" aria-hidden />}
              label="Hide movies I've watched"
              checked={!!params.hideWatched}
              onChange={(v) => set({ hideWatched: v || undefined })}
            />
          )}
          <LibrarySwitch
            id="hide-watchlist"
            icon={<List className="size-4" aria-hidden />}
            label="Hide my watchlist"
            checked={!!params.hideWatchlist}
            onChange={(v) => set({ hideWatchlist: v || undefined })}
          />
          <LibrarySwitch
            id="hide-disliked"
            icon={<ThumbsDown className="size-4" aria-hidden />}
            label="Hide titles I disliked"
            checked={!!params.hideDisliked}
            onChange={(v) => set({ hideDisliked: v || undefined })}
          />
        </FilterSection>
      )}
    </div>
  );
}

function LibrarySwitch({
  id,
  icon,
  label,
  checked,
  onChange,
}: {
  id: string;
  icon: ReactNode;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex min-h-10 md:min-h-8 items-center justify-between gap-3">
      <Label
        htmlFor={id}
        className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
      >
        {icon}
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

// ------------------------------------------------------------ services

function ServicesSection({
  params,
  onChange,
  region,
  onRegionChange,
  options,
  names,
  onNames,
}: FilterPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const providers = options?.providers ?? [];
  const picked = params.with_watch_providers ?? [];
  // Picked services stay visible even when they sit past the first rows.
  const shown = showAll
    ? providers
    : [
        ...providers.slice(0, SERVICES_SHOWN),
        ...providers.slice(SERVICES_SHOWN).filter((p) => picked.includes(p.id)),
      ];
  const effectiveRegion = params.watch_region ?? region;
  const availability = toCodes(params.with_watch_monetization_types);
  const summary = [
    joinNames(picked, names.providers, "service"),
    ...availability.map((a) => AVAILABILITY_CHOICES.find((c) => c.value === a)?.label),
  ]
    .filter(Boolean)
    .join(", ");

  const toggle = (item: LogoItem) => {
    onNames({ providers: { ...names.providers, [item.id]: item.name } });
    onChange(
      withRegion({ ...params, with_watch_providers: toggleId(picked, item.id) }, effectiveRegion)
    );
  };

  const regionCodes = POPULAR_COUNTRIES.some((c) => c.code === effectiveRegion)
    ? POPULAR_COUNTRIES.map((c) => c.code)
    : [effectiveRegion, ...POPULAR_COUNTRIES.map((c) => c.code)];

  return (
    <FilterSection
      title="Where to watch"
      summary={summary || null}
      onClear={() =>
        onChange(
          clean({
            ...params,
            with_watch_providers: undefined,
            with_watch_monetization_types: undefined,
          })
        )
      }
      defaultOpen
    >
      <div className="flex items-center justify-between gap-2">
        <SubLabel>Services in</SubLabel>
        <Select
          value={effectiveRegion}
          onValueChange={(r) => {
            onRegionChange(r);
            if (params.watch_region) onChange(clean({ ...params, watch_region: r }));
          }}
        >
          <SelectTrigger className="data-[size=default]:h-10 md:data-[size=default]:h-8 w-auto gap-1 border-none bg-transparent dark:bg-transparent shadow-none px-2 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {regionCodes.map((code) => (
              <SelectItem key={code} value={code}>
                {countryName(code)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {providers.length === 0 ? (
        <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-4 gap-2" aria-hidden>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : (
        <LogoGrid items={shown} selected={picked} onToggle={toggle} />
      )}
      {providers.length > SERVICES_SHOWN && (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="min-h-10 md:min-h-8 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {showAll ? "Show fewer" : `Show all ${providers.length} services`}
        </button>
      )}
      <SubLabel>How you pay</SubLabel>
      <div className="flex flex-wrap gap-2">
        {AVAILABILITY_CHOICES.map((c) => (
          <FilterChip
            key={c.value}
            selected={availability.includes(c.value)}
            onClick={() =>
              onChange(
                withRegion(
                  {
                    ...params,
                    with_watch_monetization_types: toggleCode(
                      params.with_watch_monetization_types,
                      c.value
                    ),
                  },
                  effectiveRegion
                )
              )
            }
          >
            {c.label}
          </FilterChip>
        ))}
      </div>
    </FilterSection>
  );
}

// ------------------------------------------------------------ genres

function GenresSection({
  params,
  onChange,
}: {
  params: BrowseParams;
  onChange: (p: BrowseParams) => void;
}) {
  const genres = params.media_type === "tv" ? TV_GENRE_LIST : MOVIE_GENRE_LIST;
  const included = toIds(params.with_genres);
  const excluded = toIds(params.without_genres);
  const nameOf = (id: number) => genres.find((g) => g.id === id)?.name ?? "";
  const summary = [
    ...included.map(nameOf),
    ...excluded.map((id) => `no ${nameOf(id).toLowerCase()}`),
  ].join(", ");

  return (
    <FilterSection
      title="Genres"
      summary={summary || null}
      onClear={() =>
        onChange(clean({ ...params, with_genres: undefined, without_genres: undefined }))
      }
      defaultOpen
    >
      <SubLabel>Tap once to include, again to exclude.</SubLabel>
      <div className="flex flex-wrap gap-2">
        {[...genres]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((g) => (
            <TriStateChip
              key={g.id}
              label={g.name}
              state={genreState(params, g.id)}
              onClick={() => onChange(cycleGenre(params, g.id))}
            />
          ))}
      </div>
      {included.length >= 2 && (
        <ScaleSelect
          label="Genre match"
          value={params.genre_mode === "any" ? "any" : "all"}
          allowAny={false}
          options={[
            { value: "all", label: "Every genre picked" },
            { value: "any", label: "Any genre picked" },
          ]}
          onChange={(v) =>
            onChange(clean({ ...params, genre_mode: v === "any" ? "any" : undefined }))
          }
        />
      )}
    </FilterSection>
  );
}

// ------------------------------------------------------------ years

function YearsSection({
  params,
  onChange,
}: {
  params: BrowseParams;
  onChange: (p: BrowseParams) => void;
}) {
  const { gte, lte } = yearRange(params);
  const window = dateWindow(params);
  const decade = decadeKey(params);
  // A fixed bound: the panel renders under ISR, so no clock here.
  const maxYear = 2100;

  const commit = (which: "gte" | "lte", raw: string) => {
    const n = raw.trim() === "" ? undefined : Number(raw);
    if (n !== undefined && (!Number.isInteger(n) || n < 1870 || n > maxYear)) return;
    const next = which === "gte" ? { gte: n, lte } : { gte, lte: n };
    if (next.gte === gte && next.lte === lte) return;
    onChange(setYears(params, next.gte, next.lte));
  };

  return (
    <FilterSection
      title="Release year"
      summary={yearsPhrase(params, null)}
      onClear={() => onChange(setYears(params))}
      defaultOpen
    >
      <div className="flex flex-wrap gap-2">
        {DECADE_CHOICES.map((d) => (
          <FilterChip
            key={d.key}
            selected={decade === d.key}
            onClick={() =>
              onChange(decade === d.key ? setYears(params) : setYears(params, d.gte, d.lte))
            }
          >
            {d.label}
          </FilterChip>
        ))}
      </div>
      {(window.from || window.to) && (
        <p className="text-xs text-muted-foreground">
          Showing a set window of dates. Pick a decade or type years to replace it.
        </p>
      )}
      <div className="flex items-center gap-2">
        <YearInput
          key={`gte-${gte ?? ""}`}
          label="From year"
          placeholder="From"
          defaultValue={gte}
          max={maxYear}
          onCommit={(v) => commit("gte", v)}
        />
        <span className="text-muted-foreground" aria-hidden>
          to
        </span>
        <YearInput
          key={`lte-${lte ?? ""}`}
          label="To year"
          placeholder="To"
          defaultValue={lte}
          max={maxYear}
          onCommit={(v) => commit("lte", v)}
        />
      </div>
    </FilterSection>
  );
}

function YearInput({
  label,
  placeholder,
  defaultValue,
  max,
  onCommit,
}: {
  label: string;
  placeholder: string;
  defaultValue?: number;
  max: number;
  onCommit: (value: string) => void;
}) {
  return (
    <Input
      type="number"
      inputMode="numeric"
      aria-label={label}
      placeholder={placeholder}
      min={1870}
      max={max}
      defaultValue={defaultValue ?? ""}
      onBlur={(e) => onCommit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onCommit(e.currentTarget.value);
      }}
      className="h-10 md:h-8 w-full text-sm"
    />
  );
}

// ------------------------------------------------------------ studios / networks

function MakersSection({ params, onChange, options, names, onNames }: FilterPanelProps) {
  const isTv = params.media_type === "tv";
  const key = isTv ? "with_networks" : "with_companies";
  const map = isTv ? names.networks : names.companies;
  const picked = params[key] ?? [];
  const makers = options?.makers ?? [];
  // Studios found by search, shown after the curated logos.
  const extra = picked.filter((id) => !makers.some((m) => m.id === id));

  const setPicked = (ids: number[]) => onChange(clean({ ...params, [key]: ids }));
  const remember = (item: { id: number; name: string }) =>
    onNames(
      isTv
        ? { networks: { ...map, [item.id]: item.name } }
        : { companies: { ...map, [item.id]: item.name } }
    );

  return (
    <FilterSection
      title={isTv ? "Networks" : "Studios"}
      summary={joinNames(picked, map, isTv ? "network" : "studio")}
      onClear={() => setPicked([])}
    >
      {makers.length > 0 && (
        <LogoGrid
          wide
          items={makers}
          selected={picked}
          onToggle={(item) => {
            remember(item);
            setPicked(toggleId(picked, item.id));
          }}
        />
      )}
      {!isTv && (
        <EntitySearch
          kind="company"
          selected={extra}
          names={map}
          buttonLabel="Find another studio"
          placeholder="Search studios"
          onAdd={(c) => {
            remember(c);
            setPicked([...picked, c.id]);
          }}
          onRemove={(id) => setPicked(picked.filter((x) => x !== id))}
        />
      )}
    </FilterSection>
  );
}

// ------------------------------------------------------------ people

function PeopleSection({ params, onChange, names, onNames }: FilterPanelProps) {
  const cast = useMemo<PersonOption[]>(
    () => (params.with_cast ?? []).map((id) => ({ id, name: names.cast[id] ?? "…" })),
    [params.with_cast, names.cast]
  );
  const crew = useMemo<PersonOption[]>(
    () => (params.with_crew ?? []).map((id) => ({ id, name: names.crew[id] ?? "…" })),
    [params.with_crew, names.crew]
  );
  const summary = [
    joinNames(params.with_cast ?? [], names.cast, "actor"),
    joinNames(params.with_crew ?? [], names.crew, "filmmaker"),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <FilterSection
      title="People"
      summary={summary || null}
      onClear={() => onChange(clean({ ...params, with_cast: undefined, with_crew: undefined }))}
    >
      <SubLabel>Starring</SubLabel>
      <PersonSearchCombobox
        selected={cast}
        onChange={(people) => {
          onNames({
            cast: { ...names.cast, ...Object.fromEntries(people.map((p) => [p.id, p.name])) },
          });
          onChange(clean({ ...params, with_cast: people.map((p) => p.id) }));
        }}
        placeholder="Search actors"
        filterDepartment="Acting"
      />
      <SubLabel>Directed or written by</SubLabel>
      <PersonSearchCombobox
        selected={crew}
        onChange={(people) => {
          onNames({
            crew: { ...names.crew, ...Object.fromEntries(people.map((p) => [p.id, p.name])) },
          });
          onChange(clean({ ...params, with_crew: people.map((p) => p.id) }));
        }}
        placeholder="Search directors, writers"
      />
    </FilterSection>
  );
}
