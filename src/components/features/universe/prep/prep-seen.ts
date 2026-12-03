/*
 * The viewer's own state on the Doomsday timeline (pure, tested). Built on the
 * shared definitions in `src/lib/features/seen.ts`: a film is seen when it is
 * watched; a series is seen at its last episode and "started" before that.
 */
import { mediaRefFromHref, seenState, type SeenState, type ViewerLibrary } from "@/lib/features/seen";
import type { BuilderHero, BuilderTitle } from "./prep-builder";

export interface StopViewerState {
  state: SeenState;
  /** 0 to 1 for a started series with a known episode count; null otherwise. */
  progress: number | null;
}

/** Title key → the viewer's state, for every title the viewer has seen or started. */
export function stopStates(
  titles: Record<string, BuilderTitle>,
  library: ViewerLibrary | null
): Record<string, StopViewerState> {
  const out: Record<string, StopViewerState> = {};
  if (!library) return out;
  for (const title of Object.values(titles)) {
    const ref = mediaRefFromHref(title.href);
    const state = seenState(ref, library);
    if (state === "unseen") continue;
    let progress: number | null = null;
    if (state === "started" && ref) {
      const entry = library.seriesProgress.get(ref.id);
      if (entry && entry.total != null && entry.total > 0) {
        progress = Math.min(1, Math.max(0, entry.watched / entry.total));
      }
    }
    out[title.key] = { state, progress };
  }
  return out;
}

/** The character's own titles (the target-release actor's run): how many, how many seen. */
export function heroTally(
  hero: BuilderHero,
  states: Record<string, StopViewerState>
): { total: number; seen: number } {
  const keys = [...new Set(hero.versions.filter((v) => v.arrives).flatMap((v) => v.titleKeys))];
  return {
    total: keys.length,
    seen: keys.filter((key) => states[key]?.state === "seen").length,
  };
}

/**
 * "Shang-Chi, Simu Liu. 3 titles, 1 seen." / "Thor, played by 2 actors: Chris
 * Hemsworth, Natalie Portman. 11 titles with Chris Hemsworth, all seen."
 * The seen part appears only once the viewer has seen one.
 */
export function heroSummary(
  hero: BuilderHero,
  states: Record<string, StopViewerState>
): string {
  const actors = hero.versions.map((version) => version.actor);
  const { total, seen } = heroTally(hero, states);
  const own = total === 1 ? "1 title" : `${total} titles`;
  const seenPart = seen === 0 ? "" : seen === total ? ", all seen" : `, ${seen} seen`;
  if (actors.length > 1) {
    return `${hero.role}, played by ${actors.length} actors: ${actors.join(", ")}. ${own} with ${hero.actor}${seenPart}.`;
  }
  return `${hero.role}, ${hero.actor}. ${own}${seenPart}.`;
}
