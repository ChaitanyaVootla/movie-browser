"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/lib/view-transitions";
import {
  BAR_TRANSITION_NAME,
  LENSES,
  LENS_SLUGS,
  adjacentYears,
  hubPath,
  hubSectionPath,
  lensPath,
  type LensSlug,
} from "./lenses";
import styles from "./lens-dock.module.css";

/*
 * SPIKE: the floating pill dock of the year in review. One pill per lens plus
 * the year itself, at the very top of the screen (never the bottom: that is the
 * assistant's). On desktop it sits in the condensed navbar's row, between the
 * navbar's two clusters.
 *
 * The year pill is also the year switcher: a chevron on each side of it links
 * to the year before and the year after, where there is one. From the hub they
 * lead to the other year's hub, from a lens page to the same lens of that year.
 *
 * Every pill is a real link to a section of the hub (`/year/2026#best`), so it
 * works without JavaScript and from a lens page. On the hub itself a click
 * scrolls to the section instead of navigating, and a scroll spy keeps the
 * active pill and the URL hash in step with what is on screen.
 *
 * The active pill is marked by ONE highlight element that slides and resizes
 * between pills. It is positioned straight on the DOM from the active pill's
 * measured box, so moving it never re-renders React.
 */

const TOP = "top";
type DockTarget = LensSlug | typeof TOP;

/**
 * The scroll spy's reading line, as a share of the viewport height from the
 * top: the section under that line is the active one.
 */
const SPY_LINE = 0.3;

/** How far (px) a section may sit from its scroll-margin and still count as landed. */
const LANDED_TOLERANCE = 6;

/** Re-checks after a programmatic scroll arrives, while late sections settle their heights. */
const SETTLE_CHECKS_MS = [120, 400, 900];

/** Space (px) kept between the dock and each cluster of the desktop navbar. */
const CLUSTER_GAP = 12;

/** The desktop navbar's row (nav-bar.tsx): its first and last child are the two clusters. */
const NAVBAR_ROW = "[data-testid='nav-header'] > div";

function isLensSlug(value: string): value is LensSlug {
  return LENS_SLUGS.some((slug) => slug === value);
}

function slugFromHash(hash: string): LensSlug | null {
  const value = hash.replace(/^#/, "");
  return isLensSlug(value) ? value : null;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** True when the section is not where `scrollIntoView` would put it. */
function isOffTarget(element: HTMLElement): boolean {
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  return Math.abs(element.getBoundingClientRect().top - margin) > LANDED_TOLERANCE;
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** The history entry is replaced, never pushed, and Next's own state is not passed back. */
function writeHash(target: DockTarget): void {
  const current = slugFromHash(window.location.hash);
  if (target === TOP) {
    // Only ever remove a hash this dock wrote.
    if (current === null) return;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  } else if (current !== target) {
    window.history.replaceState(null, "", `#${target}`);
  }
}

/** A chevron beside the year pill: the same page of the year before or after. */
function YearStep({
  year,
  href,
  direction,
}: {
  year: number;
  href: string;
  direction: "earlier" | "later";
}) {
  const Icon = direction === "earlier" ? ChevronLeft : ChevronRight;
  return (
    <Link
      href={href}
      // Another year is a cold render of its own (about 225 TMDB calls): only on a click.
      prefetch={false}
      aria-label={`${year} in film and TV`}
      title={String(year)}
      className={cn(
        styles.dockStep,
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
    </Link>
  );
}

export function LensDock({ year }: { year: number }) {
  const pathname = usePathname();
  const hub = hubPath(year);
  const onHub = pathname === hub;
  const pageLens = LENSES.find((lens) => pathname === lensPath(year, lens.slug))?.slug ?? null;

  // What the scroll spy last saw on the hub. Off the hub the page decides, and
  // the spy's reading is dropped on the way out: a later arrival starts at the
  // top unless a pill names a section first (onPillClick).
  const [spied, setSpied] = useState<DockTarget>(TOP);
  const [wasOnHub, setWasOnHub] = useState(onHub);
  if (wasOnHub !== onHub) {
    setWasOnHub(onHub);
    if (!onHub) setSpied(TOP);
  }
  const active: DockTarget = onHub ? spied : (pageLens ?? TOP);

  const dockRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);

  /** Sections currently under the reading line. Kept up to date even while locked. */
  const underLineRef = useRef(new Set<LensSlug>());
  /** True while a pill click (or a hash landing) is scrolling the page: the spy waits. */
  const lockedRef = useRef(false);
  /** Ends the travel in progress, if any. `resume` hands the pill back to the spy. */
  const endTravelRef = useRef<((resume: boolean) => void) | null>(null);
  /** The pathname of the last committed route, and the one Back/Forward is heading to. */
  const committedPathRef = useRef(pathname);
  const poppedToRef = useRef<string | null>(null);
  /** The pathname this document loaded on, and whether the reader has left it since. */
  const [bootPath] = useState(pathname);
  const leftBootRef = useRef(false);

  const select = useCallback((target: DockTarget) => {
    setSpied(target);
    writeHash(target);
  }, []);

  /** Read the spy: the lowest section under the line, or the top, or no change below the last. */
  const readSpy = useCallback(() => {
    if (lockedRef.current) return;
    const under = underLineRef.current;
    const current = [...LENS_SLUGS].reverse().find((slug) => under.has(slug));
    if (current) {
      select(current);
      return;
    }
    // Nothing under the line: either still in the hero, or past the last section.
    const first = document.getElementById(LENS_SLUGS[0]);
    if (first && first.getBoundingClientRect().top > window.innerHeight * SPY_LINE) select(TOP);
  }, [select]);

  /**
   * Scroll the page to a section (or the top) and hold the spy until it has
   * landed. Sections further up may only learn their real height on the way
   * (`content-visibility: auto`), so once the scroll arrives the landing is
   * checked a few times and corrected, unless the reader has taken over.
   */
  const travel = useCallback(
    (target: DockTarget, behavior: ScrollBehavior) => {
      endTravelRef.current?.(false);
      const element = target === TOP ? null : document.getElementById(target);
      if (target !== TOP && !element) return;

      lockedRef.current = true;
      select(target);

      const timers: number[] = [];
      let arrived = false;

      const correct = () => {
        if (element) {
          if (isOffTarget(element)) element.scrollIntoView({ behavior: "instant", block: "start" });
        } else if (window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      };

      const arrive = () => {
        if (arrived) return;
        arrived = true;
        window.removeEventListener("scrollend", arrive);
        correct();
        for (const delay of SETTLE_CHECKS_MS) timers.push(window.setTimeout(correct, delay));
        timers.push(window.setTimeout(takeOver, Math.max(...SETTLE_CHECKS_MS) + 50));
      };

      const end = (resume: boolean) => {
        for (const timer of timers) window.clearTimeout(timer);
        window.removeEventListener("scrollend", arrive);
        window.removeEventListener("wheel", takeOver);
        window.removeEventListener("touchstart", takeOver);
        window.removeEventListener("keydown", takeOver);
        element?.removeEventListener("contentvisibilityautostatechange", correct);
        if (endTravelRef.current === end) endTravelRef.current = null;
        lockedRef.current = false;
        if (resume) readSpy();
      };
      // `function`, so `arrive` (above) and `end` can both name it.
      function takeOver() {
        end(true);
      }

      endTravelRef.current = end;
      // The reader scrolling or typing ends the travel at once: no correction fights them.
      window.addEventListener("wheel", takeOver, { passive: true });
      window.addEventListener("touchstart", takeOver, { passive: true });
      window.addEventListener("keydown", takeOver);
      element?.addEventListener("contentvisibilityautostatechange", correct);

      if (element) element.scrollIntoView({ behavior, block: "start" });
      else window.scrollTo({ top: 0, behavior });

      if (behavior === "smooth") {
        window.addEventListener("scrollend", arrive);
        // Fallback for browsers without `scrollend`, and for a scroll that did not move.
        timers.push(window.setTimeout(arrive, 1600));
      } else {
        arrive();
      }
    },
    [readSpy, select]
  );

  // Back/Forward restores the saved scroll position (ScrollRestoration); a hash
  // landing must not fight it. Same-path pops (overlay entries) are not routes.
  useEffect(() => {
    const onPopState = () => {
      const next = window.location.pathname;
      if (next !== committedPathRef.current) poppedToRef.current = next;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  /**
   * The section this arrival on the hub should land on, if any: the hash's,
   * unless Back/Forward or a reload is about to restore a saved position.
   * Everything read here survives React running an effect twice in development.
   */
  const landingSlug = useCallback((): LensSlug | null => {
    if (!onHub || poppedToRef.current === pathname) return null;
    const slug = slugFromHash(window.location.hash);
    if (!slug) return null;
    if (pathname === bootPath && !leftBootRef.current) {
      // Still the first document. A reload or a cross-document Back restores the old position.
      const entry = performance.getEntriesByType("navigation")[0];
      const type = entry instanceof PerformanceNavigationTiming ? entry.type : "navigate";
      if (type === "reload" || type === "back_forward") return null;
    }
    return slug;
  }, [pathname, bootPath, onHub]);

  // Arriving on the hub with a hash (a pill on a lens page, a shared link), part
  // one, before the first paint: land on the section, exactly. Chapters above
  // it would otherwise be sized by estimate (`content-visibility: auto`), which
  // puts the reader in the wrong place and then corrects; `data-eager` lays
  // them out for real (year-hub.module.css). Next has already written the new
  // URL by now (it does so in an insertion effect).
  useLayoutEffect(() => {
    if (pathname !== bootPath) leftBootRef.current = true;
    const slug = landingSlug();
    const target = slug ? document.getElementById(slug) : null;
    if (!target) return;
    for (let node: Element | null = target; node; node = node.previousElementSibling) {
      if (node instanceof HTMLElement && node.dataset.lens) node.dataset.eager = "true";
    }
    target.scrollIntoView({ behavior: "instant", block: "start" });
  }, [pathname, bootPath, landingSlug]);

  // Part two, after this commit's effects: the root layout scrolls every pushed
  // route to the top in one of them. A microtask runs when they are all done
  // and before the browser paints again, so the reader never sees that scroll.
  useEffect(() => {
    committedPathRef.current = pathname;
    const slug = landingSlug();
    // Forget the pop once this commit's effects are done, so a later push to
    // the same path is not mistaken for one.
    window.setTimeout(() => {
      if (poppedToRef.current === pathname) poppedToRef.current = null;
    }, 0);
    if (!slug) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) travel(slug, "instant");
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, landingSlug, travel]);

  // The scroll spy. Sections are back to back, so at most one sits under the line.
  useEffect(() => {
    if (!onHub) return;
    const under = underLineRef.current;
    const sections = LENS_SLUGS.map((slug) => document.getElementById(slug)).filter(
      (section): section is HTMLElement => section !== null
    );
    if (sections.length === 0) return;
    const line = Math.round(SPY_LINE * 100);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id;
          if (!isLensSlug(id)) continue;
          if (entry.isIntersecting) under.add(id);
          else under.delete(id);
        }
        readSpy();
      },
      // A 1%-tall band at the reading line.
      { rootMargin: `-${line}% 0px -${99 - line}% 0px` }
    );
    for (const section of sections) observer.observe(section);
    return () => {
      observer.disconnect();
      under.clear();
      endTravelRef.current?.(false);
    };
  }, [onHub, readSpy]);

  // Desktop: the dock shares a row with the navbar's two clusters. Measure them
  // and hand the stylesheet the room each one takes, so the dock is centred
  // between them and capped short of both, whatever the account cluster holds
  // (signed in or out). Before this runs, and on a phone where the navbar is not
  // rendered, the stylesheet's own lengths apply (year.module.css). Declared
  // before the highlight effect, which reads the dock's final width.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const row = document.querySelector(NAVBAR_ROW);
    const left = row?.firstElementChild;
    const right = row?.lastElementChild;
    if (!dock || !left || !right || left === right) return;

    const measure = () => {
      const leftBox = left.getBoundingClientRect();
      const rightBox = right.getBoundingClientRect();
      if (leftBox.width === 0 || rightBox.width === 0) {
        dock.style.removeProperty("--yr-dock-left");
        dock.style.removeProperty("--yr-dock-right");
        return;
      }
      const pageWidth = document.documentElement.clientWidth;
      dock.style.setProperty("--yr-dock-left", `${Math.ceil(leftBox.right + CLUSTER_GAP)}px`);
      dock.style.setProperty(
        "--yr-dock-right",
        `${Math.ceil(pageWidth - rightBox.left + CLUSTER_GAP)}px`
      );
    };

    measure();
    // A cluster changes size when the session resolves; its position, at a breakpoint.
    const observer = new ResizeObserver(measure);
    observer.observe(left);
    observer.observe(right);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Move the highlight under the active pill, and keep that pill in view on a phone.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const track = trackRef.current;
    const rail = railRef.current;
    const highlight = highlightRef.current;
    if (!dock || !track || !rail || !highlight) return;

    const place = () => {
      const pill = rail.querySelector<HTMLElement>("[data-active='true']");
      if (!pill) return null;
      highlight.style.width = `${pill.offsetWidth}px`;
      highlight.style.transform = `translateX(${pill.offsetLeft}px)`;
      return pill;
    };

    /** Put the highlight under the active pill and bring that pill into view. */
    const show = () => {
      const pill = place();
      if (!pill) return;
      const first = dock.dataset.ready !== "true";
      if (first) {
        // Commit the first position before transitions are switched on, so it does not slide in.
        highlight.getBoundingClientRect();
        dock.dataset.ready = "true";
      }
      // Scroll the dock itself, never the page.
      const left = pill.offsetLeft - (track.clientWidth - pill.offsetWidth) / 2;
      track.scrollTo({
        left: Math.max(0, left),
        behavior: first || prefersReducedMotion() ? "instant" : "smooth",
      });
    };

    // A document that loads on `/year/2026#people` renders "2026" as the active
    // pill (the server cannot see a hash) and corrects it a moment later. Until
    // then the stylesheet marks the right pill from `:target`; taking over now
    // would show the highlight under the wrong one and slide it across.
    const hashSlug = onHub ? slugFromHash(window.location.hash) : null;
    const waiting = dock.dataset.ready !== "true" && hashSlug !== null && hashSlug !== active;
    let fallback = 0;
    if (waiting) fallback = window.setTimeout(show, 400);
    else show();

    // Pills change width when the web font arrives or the window resizes.
    const observer = new ResizeObserver(place);
    observer.observe(rail);
    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, [active, onHub]);

  const pills: { target: DockTarget; href: string; label: string }[] = [
    { target: TOP, href: hub, label: String(year) },
    ...LENSES.map((lens) => ({
      target: lens.slug,
      href: hubSectionPath(year, lens.slug),
      label: lens.label,
    })),
  ];

  const { earlier, later } = adjacentYears(year);
  const hasSteps = earlier !== null || later !== null;
  /** The same page of another year: its hub from the hub, the same lens from a lens page. */
  const yearHref = (other: number) => (pageLens ? lensPath(other, pageLens) : hubPath(other));

  const onPillClick = (event: MouseEvent<HTMLAnchorElement>, target: DockTarget) => {
    if (!isPlainClick(event)) return;
    if (!onHub) {
      // The link navigates to the hub's section. Name the pill now, so the hub's
      // first paint already has it active.
      setSpied(target);
      return;
    }
    // On the hub, scroll there.
    event.preventDefault();
    travel(target, prefersReducedMotion() ? "instant" : "smooth");
  };

  return (
    <nav
      ref={dockRef}
      aria-label={`${year} in film and TV`}
      className={styles.dock}
      // expandable.tsx finds the dock by this, to know what it covers.
      data-year-dock=""
      style={{ viewTransitionName: BAR_TRANSITION_NAME }}
    >
      <div ref={trackRef} className={styles.dockTrack}>
        <div ref={railRef} className={styles.dockRail}>
          <span ref={highlightRef} className={styles.dockHighlight} aria-hidden="true" />
          <ul className={styles.dockList}>
            {earlier !== null && (
              <li className="flex-none">
                <YearStep year={earlier} href={yearHref(earlier)} direction="earlier" />
              </li>
            )}
            {pills.map((pill) => {
              const isActive = pill.target === active;
              const isYear = pill.target === TOP;
              return (
                <Fragment key={pill.target}>
                  <li className="flex-none">
                    <Link
                      href={pill.href}
                      data-active={isActive}
                      // On the hub the pill points at a place on this page; on a
                      // lens page it marks the lens being read (its link leads to
                      // the hub's section, so "page" would be wrong).
                      aria-current={isActive ? (onHub ? "location" : "true") : undefined}
                      onClick={(event) => onPillClick(event, pill.target)}
                      className={cn(
                        styles.dockPill,
                        isYear && hasSteps && styles.dockYear,
                        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                      )}
                    >
                      {pill.label}
                    </Link>
                  </li>
                  {isYear && later !== null && (
                    <li className="flex-none">
                      <YearStep year={later} href={yearHref(later)} direction="later" />
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ul>
        </div>
      </div>
      {/* How far down the page the reader is: scroll-driven CSS, no script. */}
      <span className={styles.dockProgress} aria-hidden="true" />
    </nav>
  );
}
