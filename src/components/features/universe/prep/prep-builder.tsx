"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { formatRuntime } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { ShareButton } from "../share-button";
import styles from "./prep.module.css";
import { HeroLanes } from "./prep-lanes";

/** One actor's run as the character: a lane on the timeline. */
export interface BuilderVersion {
  personId: number;
  actor: string;
  /** The actor in the target release: this lane runs into the node. */
  arrives: boolean;
  titleKeys: string[];
}

export interface BuilderOtherRole {
  /** Short name of the other character, e.g. "Iron Man". */
  role: string;
  titleKeys: string[];
}

/** One character in the target release. The id is its actor's person id. */
export interface BuilderHero {
  id: number;
  /** Short role name, e.g. "Thor". */
  role: string;
  /** The actor in the target release. */
  actor: string;
  portraitUrl: string | null;
  /** Everyone who has played the character on screen; the target-release actor first. */
  versions: BuilderVersion[];
  /** Other characters the same actor played in the catalogue. */
  otherRoles: BuilderOtherRole[];
  /** Marks for the years-on-screen strand: position 0..1 and kind. */
  marks: { x: number; kind: "movie" | "series" }[];
}

export interface BuilderTitle {
  key: string;
  title: string;
  year: number;
  date: string;
  href: string;
  posterUrl: string | null;
  isMovie: boolean;
  runtime: number | null;
  /** Key of the continuity the title belongs to. */
  continuity: string;
}

export interface BuilderContinuity {
  key: string;
  label: string;
  short: string;
  /** CSS colour, e.g. "var(--viz-1)". */
  color: string;
}

interface PrepBuilderProps {
  heroes: BuilderHero[];
  titles: Record<string, BuilderTitle>;
  continuities: BuilderContinuity[];
  defaultIds: number[];
  /** Page path, without query. */
  path: string;
  /** e.g. "Avengers: Doomsday" */
  label: string;
  /** Short name of the target release, e.g. "Doomsday". */
  wordmark: string;
  /** Caption of the node the arriving lanes run into. */
  rootLabel: string;
  /** ISO date of the target film: the right end of the timeline. */
  targetDate: string;
  /** Server-rendered sections shown between the timeline and the cast. */
  children?: ReactNode;
}

const PARAM = "heroes";
/** Which extra titles the list includes: "versions", "roles" or both. */
const PARAM_MORE = "more";

interface Extras {
  versions: boolean;
  roles: boolean;
}

const NO_EXTRAS: Extras = { versions: false, roles: false };

function subscribe(): () => void {
  return () => {};
}

function parseIds(search: string, known: Set<number>): number[] | null {
  const raw = new URLSearchParams(search).get(PARAM);
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map(Number)
    .filter((id) => known.has(id));
  return ids.length > 0 ? ids : null;
}

function parseExtras(search: string): Extras {
  const raw = (new URLSearchParams(search).get(PARAM_MORE) ?? "").split(",");
  return { versions: raw.includes("versions"), roles: raw.includes("roles") };
}

function queryFor(ids: number[], extras: Extras): string {
  const parts: string[] = [];
  if (ids.length > 0) parts.push(`${PARAM}=${ids.join(",")}`);
  const more = [extras.versions ? "versions" : null, extras.roles ? "roles" : null].filter(
    (value): value is string => value !== null
  );
  if (more.length > 0) parts.push(`${PARAM_MORE}=${more.join(",")}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

interface Row {
  title: BuilderTitle;
  /** Why the title is on the list: "Thor", "Human Torch (Chris Evans)". */
  who: string[];
}

interface CatchUp {
  rows: Row[];
  /** Titles the "earlier versions" switch adds to the default list. */
  versionExtra: number;
  /** Titles the "other roles" switch adds to the default list. */
  roleExtra: number;
}

/**
 * The catch-up list for the chosen characters. By default: what the actor in the
 * target release did as the character. The switches add the other actors' titles
 * as the same character, and the same actor's titles as other characters.
 */
function buildList(
  chosen: BuilderHero[],
  titles: Record<string, BuilderTitle>,
  extras: Extras
): CatchUp {
  const reasons = new Map<string, string[]>();
  const add = (titleKeys: string[], who: string) => {
    for (const key of titleKeys) {
      const list = reasons.get(key) ?? [];
      if (!list.includes(who)) list.push(who);
      reasons.set(key, list);
    }
  };
  for (const hero of chosen) {
    for (const version of hero.versions) {
      if (version.arrives) add(version.titleKeys, hero.role);
    }
  }
  const base = new Set(reasons.keys());
  const versionKeys = new Set<string>();
  const roleKeys = new Set<string>();
  for (const hero of chosen) {
    for (const version of hero.versions) {
      if (version.arrives) continue;
      version.titleKeys.forEach((key) => versionKeys.add(key));
      if (extras.versions) add(version.titleKeys, `${hero.role} (${version.actor})`);
    }
    for (const role of hero.otherRoles) {
      role.titleKeys.forEach((key) => roleKeys.add(key));
      if (extras.roles) add(role.titleKeys, `${role.role} (${hero.actor})`);
    }
  }
  const rows = [...reasons.entries()]
    .flatMap(([key, who]) => {
      const title = titles[key];
      return title ? [{ title, who }] : [];
    })
    .sort((a, b) => a.title.date.localeCompare(b.title.date));
  const fresh = (keys: Set<string>) =>
    [...keys].filter((key) => !base.has(key) && titles[key]).length;
  return { rows, versionExtra: fresh(versionKeys), roleExtra: fresh(roleKeys) };
}

function chipStyle(color: string | undefined): CSSProperties {
  return { "--c": color ?? "currentColor" } as CSSProperties;
}

export function PrepBuilder({
  heroes,
  titles,
  continuities,
  defaultIds,
  path,
  label,
  wordmark,
  rootLabel,
  targetDate,
  children,
}: PrepBuilderProps) {
  const known = useMemo(() => new Set(heroes.map((hero) => hero.id)), [heroes]);
  const byContinuity = useMemo(
    () => new Map(continuities.map((continuity) => [continuity.key, continuity])),
    [continuities]
  );
  const colors = useMemo(
    () => Object.fromEntries(continuities.map((continuity) => [continuity.key, continuity.color])),
    [continuities]
  );
  // A shared link carries the picks in the query. Read it without an effect so the
  // first client render matches the server (which renders the defaults).
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => ""
  );
  const [picked, setPicked] = useState<number[] | null>(null);
  const [toggled, setToggled] = useState<Extras | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const selected = picked ?? parseIds(search, known) ?? defaultIds;
  const extras = toggled ?? (search ? parseExtras(search) : NO_EXTRAS);
  const selectedSet = new Set(selected);

  function commit(next: number[], nextExtras: Extras = extras) {
    const apply = () => {
      setPicked(next);
      setToggled(nextExtras);
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Rows carry view-transition names, so the list re-flows instead of jumping.
    if (!reduced && "startViewTransition" in document) {
      document.startViewTransition(() => flushSync(apply));
    } else {
      apply();
    }
    window.history.replaceState(null, "", `${path}${queryFor(next, nextExtras)}`);
  }

  function toggle(id: number) {
    commit(selectedSet.has(id) ? selected.filter((other) => other !== id) : [...selected, id]);
  }

  const chosen = heroes.filter((hero) => selectedSet.has(hero.id));

  const { rows, versionExtra, roleExtra } = buildList(chosen, titles, extras);
  const films = rows.filter((row) => row.title.isMovie);
  const series = rows.length - films.length;
  const filmMinutes = films.reduce((sum, row) => sum + (row.title.runtime ?? 0), 0);

  const roleList = chosen.map((hero) => hero.role).join(", ");
  const shareText =
    chosen.length > 0
      ? `My ${label} catch-up: ${roleList}. ${rows.length} titles, ${formatRuntime(filmMinutes)} of films.`
      : `Build your ${label} catch-up list.`;
  const sharePath = `${path}${queryFor(selected, extras)}`;

  return (
    <div className="space-y-16 md:space-y-24">
      <div className="grid items-start gap-x-12 gap-y-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <section aria-labelledby="lanes-heading" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="lanes-heading" className={styles.sectionTitle}>
              Every road leads here
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => commit(heroes.map((h) => h.id))}
              >
                Everyone
              </button>
              <button type="button" className={styles.ghostButton} onClick={() => commit([])}>
                Clear
              </button>
            </div>
          </div>
          <p className="max-w-2xl text-sm text-white/75">
            Each character has one lane for every actor who has played it. The lane of the actor in{" "}
            {wordmark} runs on to the right; the others stop after their last title. Every stop is a
            title, coloured by the film universe it belongs to. Pick the characters you care about.
          </p>

          <div className="space-y-3">
            <ul
              className="flex flex-wrap gap-2"
              aria-label="Film universes. Choose one to dim the rest."
            >
              {continuities.map((continuity) => (
                <li key={continuity.key}>
                  <button
                    type="button"
                    className={styles.legendPill}
                    style={chipStyle(continuity.color)}
                    aria-pressed={filter === continuity.key}
                    title={continuity.label}
                    onClick={() => setFilter(filter === continuity.key ? null : continuity.key)}
                  >
                    <span className={styles.chipDot} aria-hidden="true" />
                    {continuity.short}
                  </button>
                </li>
              ))}
            </ul>
            <ul className={styles.legendKey}>
              <li>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <circle className={styles.keyFilm} cx="8" cy="8" r="5" />
                </svg>
                Film
              </li>
              <li>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <circle className={styles.keySeries} cx="8" cy="8" r="4.25" />
                </svg>
                Series
              </li>
              <li>
                <svg viewBox="0 0 28 16" aria-hidden="true">
                  <path className={styles.keyArrives} d="M1 8H27" />
                </svg>
                In {wordmark}
              </li>
              <li>
                <svg viewBox="0 0 28 16" aria-hidden="true">
                  <path className={styles.keyEnds} d="M1 8H22M22 2V14" />
                </svg>
                Another actor, ends at their last title
              </li>
              <li>
                <svg viewBox="0 0 28 16" aria-hidden="true">
                  <path className={styles.keyTie} d="M1 8H27" />
                  <path className={styles.keyGlyph} d="M14 3L19 8L14 13L9 8Z" />
                </svg>
                Same actor, another character
              </li>
            </ul>
          </div>

          <div className={styles.lanesScroll}>
            <HeroLanes
              heroes={heroes}
              titles={titles}
              colors={colors}
              selected={selectedSet}
              filter={filter}
              onToggle={toggle}
              rootLabel={rootLabel}
              targetDate={targetDate}
            />
          </div>
        </section>

        <section aria-labelledby="list-heading" className={cn(styles.panel, "min-w-0 space-y-5")}>
          <h2 id="list-heading" className={styles.sectionTitle}>
            Your catch-up
          </h2>
          <div aria-live="polite" className="space-y-2">
            <p className={styles.summaryFigure}>
              {filmMinutes > 0
                ? formatRuntime(filmMinutes)
                : rows.length > 0
                  ? `${rows.length}`
                  : "0h"}
            </p>
            <p className="text-sm text-white/75">
              {chosen.length === 0
                ? "Pick a hero to start your list."
                : `${films.length} ${films.length === 1 ? "film" : "films"}${
                    series > 0 ? ` and ${series} ${series === 1 ? "series" : "series"}` : ""
                  } for ${chosen.length} ${chosen.length === 1 ? "hero" : "heroes"}. Runtime counts films only.`}
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              role="switch"
              className={styles.switch}
              aria-checked={extras.versions}
              onClick={() => commit(selected, { ...extras, versions: !extras.versions })}
            >
              <span className={styles.switchTrack} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Include earlier versions</span>
                <span className="block text-xs font-medium text-muted-foreground">
                  {versionExtra > 0
                    ? `Other actors as the same characters: ${versionExtra} more ${versionExtra === 1 ? "title" : "titles"}`
                    : "No other actor has played your picks"}
                </span>
              </span>
            </button>
            <button
              type="button"
              role="switch"
              className={styles.switch}
              aria-checked={extras.roles}
              onClick={() => commit(selected, { ...extras, roles: !extras.roles })}
            >
              <span className={styles.switchTrack} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  Include other roles by the same actor
                </span>
                <span className="block text-xs font-medium text-muted-foreground">
                  {roleExtra > 0
                    ? `The same actors as other characters: ${roleExtra} more ${roleExtra === 1 ? "title" : "titles"}`
                    : "None of your picks played another character here"}
                </span>
              </span>
            </button>
          </div>
          <ShareButton
            title={`${label} catch-up`}
            text={shareText}
            path={sharePath}
            className={styles.shareButton}
            label="Share my list"
          />
          <ol className={styles.panelList}>
            {rows.map((row, index) => {
              const continuity = byContinuity.get(row.title.continuity);
              return (
                <li
                  key={row.title.key}
                  className={styles.row}
                  style={{ viewTransitionName: `prep-${row.title.key}` }}
                >
                  <span className={styles.rowIndex} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className={styles.rowPoster}>
                    {row.title.posterUrl && (
                      <Image
                        src={row.title.posterUrl}
                        alt=""
                        fill
                        sizes="48px"
                        unoptimized
                        className="object-cover"
                      />
                    )}
                  </span>
                  <span className="min-w-0 space-y-1">
                    <Link
                      href={row.title.href}
                      prefetch={false}
                      className="block truncate rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {row.title.title}{" "}
                      <span className="font-normal text-muted-foreground">({row.title.year})</span>
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                      <span>
                        {row.title.isMovie
                          ? row.title.runtime
                            ? formatRuntime(row.title.runtime)
                            : "Film"
                          : "Series"}
                      </span>
                      {continuity && (
                        <span
                          className={styles.chip}
                          style={chipStyle(continuity.color)}
                          title={continuity.label}
                        >
                          <span className={styles.chipDot} aria-hidden="true" />
                          {continuity.short}
                        </span>
                      )}
                    </span>
                    <span className={cn(styles.who, "block text-xs font-medium")}>
                      {row.who.join(", ")}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {children}

      <section aria-labelledby="roster-heading" className="space-y-5">
        <h2 id="roster-heading" className={styles.sectionTitle}>
          The cast
        </h2>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 lg:grid-cols-8">
          {heroes.map((hero) => {
            const on = selectedSet.has(hero.id);
            const own = hero.versions.find((version) => version.arrives)?.titleKeys.length ?? 0;
            const faces = hero.versions.length;
            const also = hero.otherRoles[0]?.role;
            return (
              <li key={hero.id}>
                <button
                  type="button"
                  className={styles.tile}
                  aria-pressed={on}
                  onClick={() => toggle(hero.id)}
                >
                  <span className={styles.tileArt}>
                    {hero.portraitUrl && (
                      <Image
                        src={hero.portraitUrl}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 12vw, (min-width: 640px) 22vw, 30vw"
                        unoptimized
                        className={cn(styles.tileFace, "object-cover")}
                      />
                    )}
                    <span className={styles.tileCheck} aria-hidden="true">
                      ✓
                    </span>
                  </span>
                  <span className="mt-2 block text-sm font-semibold leading-tight line-clamp-2">
                    {hero.role}
                  </span>
                  <span className="block truncate text-xs font-medium text-muted-foreground">
                    {hero.actor}
                  </span>
                  <span className={styles.strand} aria-hidden="true">
                    {hero.marks.map((mark, index) => (
                      <span
                        key={index}
                        className={styles.mark}
                        data-kind={mark.kind}
                        style={{ "--x": mark.x } as CSSProperties}
                      />
                    ))}
                  </span>
                  <span className="mt-1 block text-[11px] font-medium text-muted-foreground tabular-nums">
                    {own === 0
                      ? "No earlier titles"
                      : `${own} earlier ${own === 1 ? "title" : "titles"}`}
                  </span>
                  {faces > 1 && (
                    <span className="block text-[11px] font-medium text-muted-foreground tabular-nums">
                      Played by {faces} actors
                    </span>
                  )}
                  {also && (
                    <span className="block truncate text-[11px] font-medium text-muted-foreground">
                      Also played {also}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
