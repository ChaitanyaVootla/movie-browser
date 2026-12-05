"use client";

/**
 * Every /browse filter, grouped. Used as the desktop sidebar (changes apply at
 * once) and inside the mobile drawer (changes apply on "Show N titles").
 */
import { useMemo, useState, type ReactNode } from "react";
import { getCode, getNames } from "country-list";
import { useSession } from "next-auth/react";
import { Eye, List, ThumbsDown } from "lucide-react";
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
import { MOVIE_GENRE_LIST, TV_GENRE_LIST } from "@/lib/discover";
import { ALL_LANGUAGES, POPULAR_COUNTRIES } from "@/lib/topics";
import {
  AVAILABILITY_CHOICES,
  QUICK_LANGUAGES,
  SERVICES_SHOWN,
  TV_STATUS_CHOICES,
  TV_TYPE_CHOICES,
  certChoices,
} from "@/lib/browse/options";
import {
  clean,
  cycleGenre,
  genreState,
  toCodes,
  toIds,
  toggleCode,
  toggleId,
  withRegion,
  type BrowseParams,
} from "@/lib/browse/state";
import { countryName, languageName, type BrowseNames } from "@/lib/browse/describe";
import type { BrowseOptions } from "@/server/services/browse-options";
import { EntitySearch } from "./entity-search";
import { LengthSection, RatingSection, YearsSection } from "./range-sections";
import { MakersSection, PeopleSection, joinNames } from "./entity-sections";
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
  /** The last year the year slider reaches (from the render day, never the clock). */
  maxYear: number;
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

export function FilterPanel(props: FilterPanelProps) {
  const { params, onChange } = props;
  const { status } = useSession();
  const media = params.media_type;
  const set = (patch: Partial<BrowseParams>) => onChange(clean({ ...params, ...patch }));

  return (
    <div className="pb-6">
      <ServicesSection {...props} />
      <GenresSection params={params} onChange={onChange} />
      <YearsSection params={params} onChange={onChange} maxYear={props.maxYear} />

      <RatingSection params={params} onChange={onChange} />
      <LengthSection params={params} onChange={onChange} />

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
