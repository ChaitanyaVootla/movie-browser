"use client";

/** The /browse filters that search for named things: studios / networks and people. */
import { useMemo } from "react";
import {
  PersonSearchCombobox,
  type PersonOption,
} from "@/components/features/discover/person-search-combobox";
import { clean, toggleId } from "@/lib/browse/state";
import { EntitySearch } from "./entity-search";
import type { FilterPanelProps } from "./filter-panel";
import { FilterSection, LogoGrid, SubLabel } from "./primitives";

/** "Netflix, HBO" for one or two known names, else "3 services". */
export function joinNames(
  ids: number[],
  names: Record<number, string>,
  noun: string
): string | null {
  if (ids.length === 0) return null;
  const known = ids.map((id) => names[id]).filter(Boolean);
  if (known.length === ids.length && ids.length <= 2) return known.join(", ");
  return `${ids.length} ${noun}${ids.length === 1 ? "" : "s"}`;
}

// ------------------------------------------------------------ studios / networks

export function MakersSection({ params, onChange, options, names, onNames }: FilterPanelProps) {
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

export function PeopleSection({ params, onChange, names, onNames }: FilterPanelProps) {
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
