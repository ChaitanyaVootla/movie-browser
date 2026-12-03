"use client";

import { useMemo, useState } from "react";
import { useViewerHistory, type ViewerHistory } from "@/components/features/media/viewer-state";
import { PICK_RESERVE, usePicksTopUp } from "./picks-top-up";
import { visibleForViewer } from "./viewer-filter";
import type { HomeFeature } from "./types";

/*
 * How OUR PICKS react to the viewer (DESIGN.md -> Home page -> Fact lists and
 * our picks). Before the store hydrates (the server HTML, guests, the first
 * client render) a section shows the cached default. After, it decides ONCE
 * what this viewer sees, and keeps it: marking a card watched later does not
 * pull it away. If the pointer or focus was already inside the section when
 * the decision came, nothing is removed this visit (the cards are marked in
 * place instead), so a row never shifts under a hand.
 */

export interface ViewerDecision<T> {
  /** The decided value, or null while there is none yet (show the default). */
  value: T | null;
  /** Spread on the section, so a pointer or focus inside it holds the default. */
  sectionProps: { onPointerEnter?: () => void; onFocusCapture?: () => void };
}

/**
 * `decide` runs on every render from the first one with a hydrated store until
 * it returns non-null (it may wait for a top-up), then never again.
 */
export function useViewerDecision<T>(
  decide: (history: ViewerHistory) => T | null,
  history: ViewerHistory | null = null
): ViewerDecision<T> {
  const [touched, setTouched] = useState(false);
  const [decided, setDecided] = useState<{ value: T } | "untouched-default" | null>(null);
  if (decided === null && history) {
    if (touched) setDecided("untouched-default");
    else {
      const value = decide(history);
      if (value !== null) setDecided({ value });
    }
  }
  const touch = decided === null && !touched ? () => setTouched(true) : undefined;
  return {
    value: decided && decided !== "untouched-default" ? decided.value : null,
    sectionProps: { onPointerEnter: touch, onFocusCapture: touch },
  };
}

/**
 * The `show` items a plain pick row displays for this viewer: the ones they
 * have neither watched nor disliked. No top-up (Just added uses this).
 */
export function useViewerRow<T extends { id: number; mediaType: "movie" | "tv" }>(
  items: readonly T[],
  show: number
): { visible: T[]; rowProps: ViewerDecision<T[]>["sectionProps"] } {
  const history = useViewerHistory();
  const { value, sectionProps } = useViewerDecision((h) => visibleForViewer(items, show, h), history);
  return { visible: value ?? items.slice(0, show), rowProps: sectionProps };
}

export interface PickRowOptions {
  /** Cards the row shows. */
  show: number;
  /** Fewer unseen than this asks for a top-up. */
  topUpBelow: number;
  /** Fewer than this after the top-up hides the row. */
  hideBelow: number;
}

/**
 * A pick row that tops itself up (Streaming now): the unseen cached films, then
 * the top-up's films after the pick card's reserve, `show` at most. `state` is
 * the same vocabulary as the pick card's (`PickState`, on `data-pick-state`).
 * - Enough unseen: `filtered`. A top-up answer: `topped-up`, or `exhausted`
 *   (fewer than `hideBelow`: the row goes). Both final, decided once.
 * - In flight: `pending`, the default row stays.
 * - Failed twice: `failed`, NOT final: the unseen films if there are at least
 *   `hideBelow`, else the default row (marked in place). Never deleted for a
 *   transient failure; the next mount retries.
 */
export function usePickRow(
  items: readonly HomeFeature[],
  { show, topUpBelow, hideBelow }: PickRowOptions
): {
  visible: HomeFeature[] | null;
  state: "default" | "filtered" | "pending" | "topped-up" | "exhausted" | "failed";
  rowProps: ViewerDecision<HomeFeature[]>["sectionProps"];
} {
  const history = useViewerHistory();
  const unseen = useMemo(
    () => (history ? visibleForViewer(items, show, history) : null),
    [history, items, show]
  );
  const shownIds = useMemo(() => items.map((t) => t.id), [items]);
  const short = unseen !== null && unseen.length < topUpBelow;
  const topUp = usePicksTopUp(history, short, shownIds);
  const { value, sectionProps } = useViewerDecision<{ row: HomeFeature[]; state: "filtered" | "topped-up" | "exhausted" }>(
    (h) => {
      const base = visibleForViewer(items, show, h);
      if (base.length >= topUpBelow) return { row: base, state: "filtered" };
      if (topUp.status !== "done") return null;
      const have = new Set(base.map((t) => t.id));
      const extra = topUp.items
        .slice(PICK_RESERVE)
        .filter((t) => !have.has(t.id) && !h.watched(t.id, "movie") && !h.disliked(t.id, "movie"));
      const row = [...base, ...extra].slice(0, show);
      return row.length >= hideBelow ? { row, state: "topped-up" } : { row: [], state: "exhausted" };
    },
    history
  );
  const fallback = items.slice(0, show);
  if (value) return { visible: value.state === "exhausted" ? null : value.row, state: value.state, rowProps: sectionProps };
  if (!unseen) return { visible: fallback, state: "default", rowProps: sectionProps };
  if (topUp.status === "failed") {
    return { visible: unseen.length >= hideBelow ? unseen : fallback, state: "failed", rowProps: sectionProps };
  }
  return { visible: fallback, state: short ? "pending" : "default", rowProps: sectionProps };
}
