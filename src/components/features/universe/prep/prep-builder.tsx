"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { catchUpLeft, isSeenHref } from "@/lib/features/seen";
import { formatRuntime } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { InfoNote } from "../../spotlight/info-note";
import { SeenTag, TitleArtMark, useViewerLibrary } from "../../spotlight/viewer-state";
import { ShareButton } from "../share-button";
import styles from "./prep.module.css";
import { CastGrid } from "./prep-cast";
import { HeroLanes } from "./prep-lanes";
import { layout } from "./prep-lanes-layout";
import { ContinuityPills, LanesKey } from "./prep-legend";
import { stopStates } from "./prep-seen";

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

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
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
  const continuityByKey = useMemo(
    () => Object.fromEntries(continuities.map((continuity) => [continuity.key, continuity])),
    [continuities]
  );
  // The timeline's geometry and its shape (width / height), which sizes the stage.
  const chart = useMemo(() => layout(heroes, titles, targetDate), [heroes, titles, targetDate]);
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
  // The viewer's own watched titles, after the user store hydrates (null before,
  // so the first client render matches the cached server HTML).
  const library = useViewerLibrary();
  const [hideSeen, setHideSeen] = useState(false);
  const states = useMemo(() => stopStates(titles, library), [titles, library]);
  const anySeen = Object.values(states).some((entry) => entry.state === "seen");
  const anyWatching = Object.values(states).some((entry) => entry.state === "started");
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
  const left = library
    ? catchUpLeft(
        rows.map((row) => ({
          href: row.title.href,
          isMovie: row.title.isMovie,
          runtime: row.title.runtime,
        })),
        library
      )
    : null;
  // Only once the viewer has seen something on the list does it become "what is left".
  const personal = left !== null && left.seen > 0 ? left : null;
  const shownRows =
    personal && hideSeen && library
      ? rows.filter((row) => !isSeenHref(row.title.href, library))
      : rows;

  const listIndex = Object.fromEntries(rows.map((row, index) => [row.title.key, index + 1]));

  const roleList = chosen.map((hero) => hero.role).join(", ");
  const shareText =
    chosen.length > 0
      ? `My ${label} catch-up: ${roleList}. ${rows.length} titles, ${formatRuntime(filmMinutes)} of films.`
      : `Build your ${label} catch-up list.`;
  const sharePath = `${path}${queryFor(selected, extras)}`;

  return (
    <div className="space-y-16 md:space-y-24">
      <div
        className={styles.stage}
        style={{ "--ratio": chart.ratio } as CSSProperties}
        data-prep-stage=""
      >
        <div className={styles.stageGrid}>
          <section aria-labelledby="lanes-heading" className={styles.chartCol}>
            <div className={styles.chartHead}>
              <h2 id="lanes-heading" className={styles.stageTitle}>
                Every road leads here
              </h2>
              <InfoNote id="lanes-how" label="How to read it" about="the timeline">
                Each character has one lane for every actor who has played it. The lane of the
                actor in {wordmark} runs on to the right; the others stop after their last title.
                An earlier actor&apos;s run shares a row when the years allow, with the name beside
                it. Every stop is a title, coloured by the film universe it belongs to: point at
                one, focus it or tap it for the title. Pick a character by its name or its lane.
                Signed in, the titles you have seen turn grey.
              </InfoNote>
              <span className="ml-auto flex gap-2">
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
              </span>
            </div>
            <ContinuityPills continuities={continuities} filter={filter} onFilter={setFilter} />
            <LanesKey wordmark={wordmark} seen={anySeen} watching={anyWatching} />
            <div className={styles.chartBox}>
              <HeroLanes
                chart={chart}
                continuities={continuityByKey}
                selected={selectedSet}
                filter={filter}
                onToggle={toggle}
                states={states}
                listIndex={listIndex}
              />
            </div>
            <p className="sr-only">The lanes end at {rootLabel}.</p>
          </section>

          <section aria-labelledby="list-heading" className={styles.panel}>
            <h2 id="list-heading" className={styles.sectionTitle}>
              Your catch-up
            </h2>
            <div aria-live="polite" className="space-y-2">
              {personal ? (
                <>
                  <p className={styles.summaryFigure} data-viewer-left="">
                    {personal.left === 0
                      ? "Done"
                      : personal.filmMinutesLeft > 0
                        ? formatRuntime(personal.filmMinutesLeft)
                        : `${personal.left}`}
                  </p>
                  <p className="text-sm text-white/75">
                    {personal.left === 0
                      ? `You have seen all ${personal.total} titles for ${plural(chosen.length, "hero", "heroes")}.`
                      : `${plural(personal.filmsLeft, "film", "films")}${
                          personal.seriesLeft > 0
                            ? ` and ${plural(personal.seriesLeft, "series", "series")}`
                            : ""
                        } left for ${plural(chosen.length, "hero", "heroes")}. `}
                    {personal.left > 0 && (
                      <span className="text-[var(--sig)]">
                        You have seen {personal.seen} of {personal.total}.
                      </span>
                    )}{" "}
                    {personal.left > 0 && "Runtime counts the films you have not seen."}
                  </p>
                </>
              ) : (
                <>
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
                      : `${plural(films.length, "film", "films")}${
                          series > 0 ? ` and ${plural(series, "series", "series")}` : ""
                        } for ${plural(chosen.length, "hero", "heroes")}. Runtime counts films only.`}
                  </p>
                </>
              )}
            </div>
            <div className={styles.switches}>
              {personal && (
                <button
                  type="button"
                  role="switch"
                  className={styles.switch}
                  aria-checked={hideSeen}
                  onClick={() => setHideSeen(!hideSeen)}
                  data-viewer-hide-seen=""
                >
                  <span className={styles.switchTrack} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">Hide what I have seen</span>
                    <span className="block text-xs font-medium text-muted-foreground">
                      {`${plural(personal.seen, "title", "titles")} you marked as watched`}
                    </span>
                  </span>
                </button>
              )}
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
              {shownRows.map((row, index) => {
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
                      <TitleArtMark href={row.title.href} variant="thumb" />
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
                        <SeenTag href={row.title.href} />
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
      </div>

      {children}

      <section aria-labelledby="roster-heading" className="space-y-5">
        <h2 id="roster-heading" className={styles.sectionTitle}>
          The cast
        </h2>
        <CastGrid
          heroes={heroes}
          titles={titles}
          selected={selectedSet}
          library={library}
          onToggle={toggle}
        />
      </section>
    </div>
  );
}
