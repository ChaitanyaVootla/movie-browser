import { isNeutralMoodFacet } from "@/lib/taste/lift";
import { hasTasteCard } from "../taste/taste-data";
import {
  LAYOUT_COLS,
  type ProfileLayout,
  type ProfileWidgetData,
  type WidgetInstance,
  type WidgetMeta,
  type WidgetType,
} from "./types";

/** Static metadata for every widget type — safe to import anywhere (no JSX). */
export const WIDGET_META: Record<WidgetType, WidgetMeta> = {
  "stat.films": { type: "stat.films", category: "stat", title: "Films watched", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: () => true },
  "stat.episodes": { type: "stat.episodes", category: "stat", title: "Episodes watched", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: () => true },
  "stat.hours": { type: "stat.hours", category: "stat", title: "Hours watched", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: () => true },
  "stat.streak": { type: "stat.streak", category: "stat", title: "Longest streak", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: () => true },
  "stat.rewatches": { type: "stat.rewatches", category: "stat", title: "Rewatches", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: (d) => d.rewatchCount > 0 },
  "stat.following": { type: "stat.following", category: "stat", title: "Following", defaultSize: { w: 3, h: 1 }, minSize: { w: 2, h: 1 }, maxSize: { w: 4, h: 1 }, mobileSpan: 1, isAvailable: (d) => d.counts.following > 0 },

  "chart.ratings": { type: "chart.ratings", category: "chart", title: "Ratings histogram", defaultSize: { w: 4, h: 2 }, minSize: { w: 3, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.ratingsHistogram.some((n) => n > 0) },
  "chart.genres": { type: "chart.genres", category: "chart", title: "Top genres", defaultSize: { w: 4, h: 2 }, minSize: { w: 3, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.topGenres.length > 0 },
  "chart.decades": { type: "chart.decades", category: "chart", title: "Decades", defaultSize: { w: 4, h: 2 }, minSize: { w: 3, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.topDecades.length > 0 },
  "chart.countries": { type: "chart.countries", category: "chart", title: "Country map", defaultSize: { w: 6, h: 3 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.topCountries.length > 0 },
  "chart.activity": { type: "chart.activity", category: "chart", title: "Watch activity", defaultSize: { w: 6, h: 2 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.dailyActivity.some((x) => x.count > 0) || d.recentWatches.length > 0 },

  "showcase.favorites": { type: "showcase.favorites", category: "showcase", title: "Favorites", defaultSize: { w: 6, h: 2 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.fourFavorites.length > 0 },
  "showcase.watching": { type: "showcase.watching", category: "showcase", title: "Currently watching", defaultSize: { w: 6, h: 2 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.currentlyWatching.length > 0 },
  "showcase.lists": { type: "showcase.lists", category: "showcase", title: "Lists", defaultSize: { w: 6, h: 2 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.pinnedLists.length > 0 },
  "showcase.reviews": { type: "showcase.reviews", category: "showcase", title: "Reviews", defaultSize: { w: 12, h: 3 }, minSize: { w: 6, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.reviews.length > 0 },
  "showcase.discussions": { type: "showcase.discussions", category: "showcase", title: "Discussions", defaultSize: { w: 6, h: 3 }, minSize: { w: 4, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.discussions.length > 0 },

  // Taste profile (public snapshot only; ready = ≥10 public positive titles).
  // v2: one Taste card (posters + axis strand + moods); `taste.dna` and
  // `taste.clusters` are legacy aliases kept so saved layouts still validate
  // (resolveLayout migrates them) — they are not offered for new layouts.
  "taste.card": { type: "taste.card", category: "taste", title: "Taste", defaultSize: { w: 12, h: 3 }, minSize: { w: 6, h: 3 }, mobileSpan: 2, isAvailable: (d) => hasTasteCard(d.taste?.status === "ready" ? d.taste.snapshot : null) },
  "taste.dna": { type: "taste.dna", category: "taste", title: "Taste", defaultSize: { w: 12, h: 3 }, minSize: { w: 6, h: 3 }, mobileSpan: 2, isAvailable: () => false },
  "taste.moods": { type: "taste.moods", category: "taste", title: "Moods & themes", defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 2 }, mobileSpan: 2, isAvailable: (d) => d.taste?.status === "ready" && d.taste.snapshot.moods.some((m) => !isNeutralMoodFacet(m)) },
  "taste.people": { type: "taste.people", category: "taste", title: "People", defaultSize: { w: 6, h: 3 }, minSize: { w: 3, h: 3 }, mobileSpan: 2, isAvailable: (d) => d.taste?.status === "ready" && (d.taste.snapshot.people.mostWatched.length > 0 || d.taste.snapshot.people.highestRated.length > 0) },
  "taste.clusters": { type: "taste.clusters", category: "taste", title: "Taste", defaultSize: { w: 12, h: 3 }, minSize: { w: 6, h: 3 }, mobileSpan: 2, isAvailable: () => false },

  "text.note": { type: "text.note", category: "text", title: "Note", defaultSize: { w: 4, h: 1 }, minSize: { w: 3, h: 1 }, mobileSpan: 2, isAvailable: () => true },
};

export const ALL_WIDGET_TYPES = Object.keys(WIDGET_META) as WidgetType[];

/** Priority order widgets appear in the auto-generated default layout. */
// The stat.* tiles are left out: the stats teaser above the grid shows those
// figures and links the full page. Owners can still add them in Edit layout.
const DEFAULT_ORDER: WidgetType[] = [
  "showcase.favorites",
  "showcase.watching",
  "chart.ratings",
  "chart.genres",
  "chart.decades",
  "chart.countries",
  "chart.activity",
  "taste.card",
  "taste.moods",
  "taste.people",
  "showcase.lists",
  "showcase.reviews",
  "showcase.discussions",
];

/**
 * Shelf/row packer — places widgets left-to-right, wrapping to a new row when
 * a widget won't fit in the remaining columns. Deterministic, no overlaps,
 * matches react-grid-layout's vertical-compact behaviour closely enough that
 * the static view and the editor read the same.
 */
export function buildDefaultLayout(data: ProfileWidgetData): ProfileLayout {
  const widgets: WidgetInstance[] = [];
  let cx = 0;
  let cy = 0;
  let rowH = 0;
  for (const type of DEFAULT_ORDER) {
    const meta = WIDGET_META[type];
    if (!meta.isAvailable(data)) continue;
    const { w, h } = meta.defaultSize;
    if (cx + w > LAYOUT_COLS) {
      cy += rowH;
      cx = 0;
      rowH = 0;
    }
    widgets.push({ id: type, type, x: cx, y: cy, w, h });
    cx += w;
    rowH = Math.max(rowH, h);
  }
  return { v: 1, cols: LAYOUT_COLS, widgets };
}

const LEGACY_TASTE: ReadonlySet<WidgetType> = new Set(["taste.dna", "taste.clusters"]);

/**
 * Taste v2 migration (spec §4.1): the first legacy `taste.dna`/`taste.clusters`
 * instance becomes `taste.card` at full width (same position); further legacy
 * instances — and any second card — are dropped. Idempotent.
 */
export function migrateTasteWidgets(widgets: WidgetInstance[]): WidgetInstance[] {
  let hasCard = widgets.some((w) => w.type === "taste.card");
  const out: WidgetInstance[] = [];
  for (const w of widgets) {
    if (!LEGACY_TASTE.has(w.type)) {
      out.push(w);
      continue;
    }
    if (hasCard) continue;
    hasCard = true;
    const { w: dw, h: dh } = WIDGET_META["taste.card"].defaultSize;
    out.push({ ...w, type: "taste.card", x: 0, w: dw, h: Math.max(w.h, dh) });
  }
  return out;
}

/** Validate + coerce a stored layout; fall back to default on anything off. */
export function resolveLayout(stored: unknown, data: ProfileWidgetData): ProfileLayout {
  if (
    stored &&
    typeof stored === "object" &&
    "widgets" in stored &&
    Array.isArray((stored as ProfileLayout).widgets)
  ) {
    const layout = stored as ProfileLayout;
    const widgets = migrateTasteWidgets(layout.widgets.filter((w) => w && w.type in WIDGET_META));
    if (widgets.length > 0) {
      return { v: 1, cols: layout.cols || LAYOUT_COLS, widgets };
    }
  }
  return buildDefaultLayout(data);
}
