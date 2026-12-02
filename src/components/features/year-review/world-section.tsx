"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { flagUrl } from "@/lib/flags";
import { cn } from "@/lib/utils";
import { Expandable } from "./expandable";
import css from "./world-globe.module.css";
// Type only: world-map.ts pulls in topojson-client, which must stay out of this chunk.
import type { GlobeCountry } from "./world-map";
import styles from "./year.module.css";

/*
 * SPIKE: "Around the world". The country list is the server-rendered,
 * crawlable, keyboard-friendly version and is always here. The globe is an
 * enhancement beside it: its code (d3-geo) is a separate chunk that is only
 * requested when the section nears the viewport (an IntersectionObserver with a
 * 600px margin; until then a same-size dark sphere holds its place), and if
 * the chunk, the map file or the canvas fails, the section goes back to the
 * list alone. Once mounted, the globe's frame loop runs only while its canvas
 * is on screen in a visible tab (globe-controller.ts).
 */

/** The dark sphere that holds the globe's place until the canvas paints. */
function GlobeShell() {
  return (
    <div className={css.globe} aria-hidden="true">
      <div className={css.stage} />
      <div className={css.readout} />
    </div>
  );
}

const WorldGlobe = dynamic(() => import("./world-globe").then((module) => module.WorldGlobe), {
  ssr: false,
  loading: () => <GlobeShell />,
});

class GlobeBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

const number = new Intl.NumberFormat("en-US");

/** Rows shown on a phone before "Show all". */
const PHONE_ROWS = 12;

const focusRing = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** True when the element is (mostly) outside the part of the window a reader can see. */
function isOffScreen(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  const margin = Math.min(120, rect.height / 2);
  return rect.bottom < margin + 64 || rect.top > window.innerHeight - margin;
}

/** Open a country's detail block before the browser scrolls to it. */
function openDetail(id: string): void {
  const block = document.getElementById(id);
  if (block instanceof HTMLDetailsElement) block.open = true;
}

/** With a limit (the hub), the list gets a "Show all" under it that opens it in place. */
function ListFrame({
  expandable,
  count,
  children,
}: {
  expandable: boolean;
  count: number;
  children: ReactNode;
}) {
  if (!expandable) return children;
  return (
    <Expandable id="country-list" more={`Show all ${count} countries`} less="Show fewer">
      {children}
    </Expandable>
  );
}

export function WorldSection({
  countries,
  detailAnchors = false,
  listLimit,
}: {
  /** Every country, largest film count first. The globe is coloured by all of them. */
  countries: GlobeCountry[];
  /** The page has a detail block per country, anchored by lowercased code (#in). */
  detailAnchors?: boolean;
  /**
   * Show only the first N countries until "Show all" is pressed (the hub). The
   * rest are in the same list, hidden; a country picked on the globe shows at once.
   */
  listLimit?: number;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ code: string; seq: number } | null>(null);
  const [globeOff, setGlobeOff] = useState(false);
  const [near, setNear] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const globeRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const max = Math.max(1, ...countries.map((country) => country.filmCount));
  const limited = listLimit !== undefined && countries.length > listLimit;
  const limit = limited ? listLimit : countries.length;

  // Ask for the globe's code only once the section is close to the viewport.
  useEffect(() => {
    const element = globeRef.current;
    if (!element || near) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  const turnGlobeOff = useCallback(() => setGlobeOff(true), []);

  const selectFromList = useCallback((code: string) => {
    setSelected(code);
    setFocus((previous) => ({ code, seq: (previous?.seq ?? 0) + 1 }));
    // On a phone the globe sits above the list; bring it back so the answer is visible.
    const globe = globeRef.current;
    if (globe && isOffScreen(globe)) {
      globe.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  }, []);

  const selectFromGlobe = useCallback((code: string | null) => {
    setSelected(code);
    if (!code) return;
    // Side by side (desktop), the globe is pinned, so the row can come to it.
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    const row = listRef.current?.querySelector(`[data-code="${code}"]`);
    if (row && isOffScreen(row)) {
      row.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  }, []);

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Each country with its count and, of the films counted, the one with the most votes on TMDB.
        {!globeOff &&
          " On the globe, a brighter country has more films, on a log scale so the smaller counts still show, and borders follow Natural Earth's India point of view."}
      </p>

      <div
        className={cn(
          "grid gap-x-10 gap-y-6",
          !globeOff &&
            "lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] xl:grid-cols-[35rem_minmax(0,1fr)]"
        )}
      >
        {!globeOff && (
          <div
            ref={globeRef}
            className="min-w-0 scroll-mt-[var(--yr-dock-clear)] lg:sticky lg:top-[var(--yr-dock-clear)] lg:self-start"
          >
            {near ? (
              <GlobeBoundary onError={turnGlobeOff}>
                <WorldGlobe
                  countries={countries}
                  selectedCode={selected}
                  focus={focus}
                  onSelect={selectFromGlobe}
                  onUnavailable={turnGlobeOff}
                />
              </GlobeBoundary>
            ) : (
              <GlobeShell />
            )}
          </div>
        )}

        <ListFrame expandable={limited} count={countries.length}>
          <ul
            ref={listRef}
            className={cn(
              "grid min-w-0 content-start gap-x-8 gap-y-2",
              globeOff ? "md:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
            )}
          >
            {countries.map((country, index) => {
              const flag = flagUrl(country.code);
              const isSelected = selected === country.code;
              return (
                <li
                  key={country.code}
                  data-code={country.code}
                  data-selected={isSelected}
                  // Past the limit (the hub): hidden until the Expandable around the list opens.
                  data-rest={index >= limit && !isSelected ? "" : undefined}
                  className={cn(
                    css.row,
                    "min-w-0 px-2 py-1.5",
                    // Phone only: the long tail waits behind "Show all" (it stays in the HTML).
                    !limited && !showAll && index >= PHONE_ROWS && !isSelected && "max-sm:hidden"
                  )}
                >
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => selectFromList(country.code)}
                    className={cn(
                      css.rowButton,
                      focusRing,
                      "grid min-h-11 w-full grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 rounded-md text-left"
                    )}
                  >
                    {flag ? (
                      <Image
                        src={flag}
                        alt=""
                        width={40}
                        height={30}
                        unoptimized
                        className="h-[30px] w-10 rounded-sm object-cover"
                      />
                    ) : (
                      <span aria-hidden="true" />
                    )}
                    <span className="block min-w-0 space-y-1.5">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-semibold md:text-base">
                          {country.name}
                        </span>
                        <span className={cn(styles.total, "text-xl leading-none tabular-nums")}>
                          {number.format(country.filmCount)}
                          <span className="sr-only"> films</span>
                        </span>
                      </span>
                      <span className={cn(styles.barTrack, "block")}>
                        <span
                          className={styles.barFill}
                          style={{ "--share": country.filmCount / max } as CSSProperties}
                        />
                      </span>
                    </span>
                  </button>
                  {country.topTitle && country.topHref && (
                    <p className="flex min-h-10 items-center gap-1 pl-[3.25rem] text-xs text-muted-foreground lg:min-h-7">
                      <span className="flex-none">Most voted:</span>
                      <Link
                        href={country.topHref}
                        prefetch={false}
                        className={cn(
                          focusRing,
                          "inline-flex min-h-10 min-w-0 items-center rounded-sm text-foreground/85 underline-offset-4 hover:underline lg:min-h-7"
                        )}
                      >
                        <span className="truncate">{country.topTitle}</span>
                      </Link>
                      {detailAnchors && (
                        <a
                          href={`#${country.code.toLowerCase()}`}
                          onClick={() => openDetail(country.code.toLowerCase())}
                          className={cn(
                            focusRing,
                            "ml-auto inline-flex min-h-10 flex-none items-center rounded-sm pl-2 font-semibold text-foreground/85 underline-offset-4 hover:underline lg:min-h-7"
                          )}
                        >
                          Top 5<span className="sr-only"> films from {country.name}</span>
                        </a>
                      )}
                      {country.pageHref && (
                        <Link
                          href={country.pageHref}
                          prefetch={false}
                          className={cn(
                            focusRing,
                            "inline-flex min-h-10 flex-none items-center rounded-sm pl-2 font-semibold text-foreground/85 underline-offset-4 hover:underline lg:min-h-7",
                            !detailAnchors && "ml-auto"
                          )}
                        >
                          Its page<span className="sr-only">: {country.name}</span>
                        </Link>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </ListFrame>
        {!limited && !showAll && countries.length > PHONE_ROWS && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={cn(
              focusRing,
              "min-h-11 rounded-lg border border-border px-4 text-sm font-semibold sm:hidden"
            )}
          >
            Show all {countries.length} countries
          </button>
        )}
      </div>
    </div>
  );
}
