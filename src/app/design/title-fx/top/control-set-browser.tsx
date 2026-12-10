"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Loader2 } from "lucide-react";
import type { ControlSetEntry } from "@/lib/title-looks/control-set";
import { cn } from "@/lib/utils";
import type { CandidateRow } from "./candidate-filter";
import { CandidatesPanel } from "./candidates-panel";

export interface Row extends ControlSetEntry {
  href: string;
  frozen: boolean;
  /** Hand-made prop (skin id) the page shows, or null. */
  prop: string | null;
  /** The prop is registered but not built yet: the page shows no prop today. */
  propBuilding: boolean;
}

const FILTERS = ["All", "Props", "Authored", "Automatic", "Movies", "Series"] as const;
type Filter = (typeof FILTERS)[number];

type Group = "Props" | "Building" | "Authored" | "Automatic";
const GROUPS: { id: Group; label: string }[] = [
  { id: "Props", label: "Hand-made props (live)" },
  { id: "Building", label: "Props being built (not on the page yet)" },
  { id: "Authored", label: "Authored looks" },
  { id: "Automatic", label: "Automatic look" },
];

function groupOf(r: Row): Group {
  if (r.prop) return r.propBuilding ? "Building" : "Props";
  return r.frozen ? "Authored" : "Automatic";
}

function keep(f: Filter, q: string, r: Row): boolean {
  if (q && !r.title.toLowerCase().includes(q)) return false;
  if (f === "Movies") return r.key.startsWith("movie:");
  if (f === "Series") return r.key.startsWith("series:");
  if (f === "Props") return groupOf(r) === "Props" || groupOf(r) === "Building";
  if (f === "Authored" || f === "Automatic") return groupOf(r) === f;
  return true;
}

/** A readable name for a prop id: "golden-snitch" -> "Golden snitch". */
function propName(id: string): string {
  const words = id.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Ranked titles first (by rank), then the curated extras in their own order. */
function byRank(a: Row, b: Row): number {
  return (a.rank || Number.MAX_SAFE_INTEGER) - (b.rank || Number.MAX_SAFE_INTEGER);
}

// The selected title lives in the URL hash (#movie:27205) so a reload keeps it.
// Server snapshot is null: nothing is selected until the client knows the hash,
// so the frame never starts loading a page it is about to replace.
function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = (): string | null => decodeURIComponent(window.location.hash.slice(1));
const serverHash = (): string | null => null;

function setHash(key: string): void {
  window.history.replaceState(null, "", `#${key}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

const isDesktop = (): boolean => window.matchMedia("(min-width: 768px)").matches;

/** The framed page is same-origin: drop its site navbar, the review bar replaces it. */
function hideFramedNavbar(frame: HTMLIFrameElement): void {
  try {
    const doc = frame.contentDocument;
    if (!doc || doc.getElementById("review-frame-style")) return;
    const style = doc.createElement("style");
    style.id = "review-frame-style";
    style.textContent = '[data-testid="nav-header"]{display:none!important}';
    doc.head.appendChild(style);
  } catch (error: unknown) {
    // Cross-origin (should not happen): leave the page as it is.
    void error;
  }
}

/** The hash that opens the "Proposed next" list instead of a title (#proposed). */
const PROPOSED_HASH = "proposed";

/**
 * Review view for the control set: the list on the left, the real detail page
 * in a same-origin frame on the right (desktop). On phones the list links open
 * the page in a new tab. Arrow keys or j/k move through the visible list.
 */
export function ControlSetBrowser({
  rows,
  extras,
  candidates,
  candidatesFetchedOn,
}: {
  rows: Row[];
  extras: Row[];
  candidates: CandidateRow[];
  candidatesFetchedOn: string;
}) {
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash);
  const q = query.trim().toLowerCase();

  const all = useMemo(() => [...rows, ...extras], [rows, extras]);
  // Grouped: one section per hand-made prop (titles sharing a prop sit together, best-ranked
  // prop first), then props being built, authored looks, and automatic looks.
  const sections = useMemo(() => {
    const shown = all.filter((r) => keep(filter, q, r));
    const byProp = new Map<string, Row[]>();
    for (const r of shown) {
      if (groupOf(r) !== "Props" || !r.prop) continue;
      byProp.set(r.prop, [...(byProp.get(r.prop) ?? []), r]);
    }
    const propSections = [...byProp.entries()]
      .map(([prop, list]) => ({ id: `prop:${prop}`, label: `Prop · ${propName(prop)}`, rows: list.sort(byRank) }))
      .sort((a, b) => byRank(a.rows[0], b.rows[0]));
    const rest = GROUPS.filter((g) => g.id !== "Props").map((g) => ({
      id: g.id as string,
      label: g.label,
      rows: shown.filter((r) => groupOf(r) === g.id).sort(byRank),
    }));
    return [...propSections, ...rest].filter((g) => g.rows.length > 0);
  }, [all, filter, q]);
  const order = useMemo(() => sections.flatMap((g) => g.rows), [sections]);

  const proposedOpen = hash === PROPOSED_HASH;
  const selected = hash === null || proposedOpen ? null : (all.find((r) => r.key === hash) ?? rows[0] ?? null);
  const index = selected ? order.findIndex((r) => r.key === selected.key) : -1;

  const listRef = useRef<HTMLDivElement>(null);
  const select = useCallback((key: string) => setHash(key), []);
  const step = useCallback(
    (delta: number) => {
      if (order.length === 0) return;
      const next = index < 0 ? 0 : Math.min(order.length - 1, Math.max(0, index + delta));
      const row = order[next];
      if (row) select(row.key);
    },
    [order, index, select]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        step(-1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step]);

  // Keep the selected row in view as the keyboard moves it.
  useEffect(() => {
    if (!selected) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-key="${selected.key}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loading = selected !== null && loadedSrc !== selected.href;

  const renderRow = (r: Row) => {
    const active = selected?.key === r.key;
    return (
      <li key={r.key}>
        <a
          href={r.href}
          target="_blank"
          rel="noreferrer"
          data-key={r.key}
          aria-current={active ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !isDesktop()) return;
            e.preventDefault();
            select(r.key);
          }}
          className={cn(
            "flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/60",
            active && "bg-muted"
          )}
        >
          <span className="w-7 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
            {r.rank || "+"}
          </span>
          {r.posterPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`https://image.tmdb.org/t/p/w92${r.posterPath}`}
              alt=""
              width={32}
              height={48}
              className="h-12 w-8 shrink-0 rounded object-cover"
              loading="lazy"
            />
          ) : (
            <div className="h-12 w-8 shrink-0 rounded bg-muted" />
          )}
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-sm", active ? "font-semibold" : "font-medium")}>
              {r.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {r.year ?? "n/a"} · {r.key.startsWith("series:") ? "series" : "movie"} ·{" "}
              {r.votes.toLocaleString()} votes
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {r.prop && (
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-300">
                {r.prop}
                {r.propBuilding ? " · building" : ""}
              </span>
            )}
            {r.frozen && !r.prop && (
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] text-primary">
                look
              </span>
            )}
          </div>
        </a>
      </li>
    );
  };

  return (
    <div className="bg-background md:fixed md:inset-x-0 md:top-16 md:z-40 md:flex md:h-[calc(100dvh-4rem)]">
      <aside className="flex min-h-0 flex-col border-border md:w-[380px] md:shrink-0 md:border-r">
        <div className="space-y-3 border-b border-border px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+1rem)] md:pt-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Top 100 control set</h1>
            <p className="text-xs text-muted-foreground">
              Most-voted 75 movies + 25 series, plus curated extras, grouped by what the page shows. ↑ ↓ or j / k to move.
            </p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title"
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={cn(
                  "min-h-10 rounded-full border border-border px-3 text-xs md:min-h-8",
                  filter === f ? "bg-foreground text-background" : "text-muted-foreground"
                )}
              >
                {f}
              </button>
            ))}
            <span className="self-center pl-1 text-xs text-muted-foreground">
              {order.length} shown
            </span>
          </div>
        </div>
        <CandidatesPanel
          rows={candidates}
          fetchedOn={candidatesFetchedOn}
          open={proposedOpen}
          onOpenChange={(next) => setHash(next ? PROPOSED_HASH : (rows[0]?.key ?? ""))}
        />
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto pb-24 md:pb-0">
          {sections.map((g) => (
            <section key={g.id}>
              <p className="sticky top-0 z-10 border-y border-border bg-muted px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {g.label} · {g.rows.length}
              </p>
              <ul className="divide-y divide-border">{g.rows.map(renderRow)}</ul>
            </section>
          ))}
        </div>
      </aside>

      <section className="hidden min-w-0 flex-1 flex-col md:flex">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={index <= 0}
            aria-label="Previous title"
            className="grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          >
            <ChevronUp className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={index < 0 || index >= order.length - 1}
            aria-label="Next title"
            className="grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          >
            <ChevronDown className="size-4" />
          </button>
          <p className="min-w-0 flex-1 truncate text-sm">
            {selected ? (
              <>
                <span className="font-medium">{selected.title}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {selected.key}
                  {selected.prop
                    ? ` · prop: ${selected.prop}${selected.propBuilding ? " (being built, not shown yet)" : ""}`
                    : selected.frozen
                      ? " · authored look"
                      : " · automatic look"}
                </span>
              </>
            ) : null}
          </p>
          {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          {selected && (
            <a
              href={selected.href}
              target="_blank"
              rel="noreferrer"
              className="flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Open <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
        {selected ? (
          <iframe
            key={selected.href}
            src={selected.href}
            title={selected.title}
            onLoad={(e) => {
              setLoadedSrc(selected.href);
              hideFramedNavbar(e.currentTarget);
            }}
            className="min-h-0 w-full flex-1 border-0 bg-background"
          />
        ) : (
          <div className="flex-1" />
        )}
      </section>
    </div>
  );
}
