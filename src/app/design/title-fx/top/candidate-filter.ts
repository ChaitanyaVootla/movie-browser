import type { PropCandidate } from "@/lib/title-looks/candidates.generated";
import type { CandidateProposal, ProposalKind } from "@/lib/title-looks/candidate-proposals";

/** One row of the "Proposed next" list: the fetched title, the director's proposal, and what exists today. */
export interface CandidateRow extends PropCandidate, CandidateProposal {
  /** False when the title entered the pool after the proposals were written. */
  reviewed: boolean;
  /** The title already has a hand-made prop or an authored look on its page. */
  done: boolean;
  /** The live prop's skin id, "look" for an authored look without a prop, else null. */
  doneAs: string | null;
  href: string;
  /** `reuse` in words: the skin or preset id, or the title whose proposed prop it shares. */
  reuseLabel: string | null;
}

export type CandidateSort = "votes" | "popularity" | "release";

export interface CandidateFilter {
  /** Vote floor. 0 = no floor. */
  minVotes: number;
  /**
   * Keep titles under the vote floor when their popularity is at least this
   * (new and unreleased titles have few votes). 0 = the floor is strict.
   */
  keepPopularAbove: number;
  sort: CandidateSort;
  type: "all" | "movie" | "tv";
  kind: "all" | ProposalKind;
  releasedOnly: boolean;
  hideDone: boolean;
}

export const VOTE_PRESETS = [0, 1000, 5000, 10000, 15000, 20000] as const;
/** Popularity that rescues a low-vote title when "keep popular new titles" is on. */
export const POPULAR_RESCUE = 60;

export const DEFAULT_CANDIDATE_FILTER: CandidateFilter = {
  minVotes: 0,
  keepPopularAbove: POPULAR_RESCUE,
  sort: "votes",
  type: "all",
  kind: "all",
  releasedOnly: false,
  hideDone: true,
};

/** A proposal for a title nobody has written one for yet. */
export const UNREVIEWED: CandidateProposal = {
  kind: "wait",
  idea: "Not reviewed yet: it entered the pool after the proposals were written.",
  effort: "S",
  priority: 3,
};

export function passesVotes(row: Pick<CandidateRow, "votes" | "popularity">, f: Pick<CandidateFilter, "minVotes" | "keepPopularAbove">): boolean {
  if (row.votes >= f.minVotes) return true;
  return f.keepPopularAbove > 0 && row.popularity >= f.keepPopularAbove;
}

function compare(sort: CandidateSort): (a: CandidateRow, b: CandidateRow) => number {
  if (sort === "popularity") return (a, b) => b.popularity - a.popularity || b.votes - a.votes;
  if (sort === "release") {
    // Newest first; titles without a date are the furthest out, so they lead.
    return (a, b) => (b.releaseDate ?? "9999").localeCompare(a.releaseDate ?? "9999") || b.popularity - a.popularity;
  }
  return (a, b) => b.votes - a.votes || b.popularity - a.popularity;
}

/** The rows the list shows, in order. Pure: the input is not changed. */
export function filterCandidates(rows: readonly CandidateRow[], f: CandidateFilter): CandidateRow[] {
  return rows
    .filter((r) => {
      if (!passesVotes(r, f)) return false;
      if (f.type !== "all" && r.type !== f.type) return false;
      if (f.kind !== "all" && r.kind !== f.kind) return false;
      if (f.releasedOnly && !r.released) return false;
      if (f.hideDone && r.done) return false;
      return true;
    })
    .sort(compare(f.sort));
}

export interface CandidateCounts {
  total: number;
  prop: number;
  atmosphere: number;
  none: number;
  wait: number;
  /** Props that are new builds (no `reuse`). */
  newProps: number;
}

export function countCandidates(rows: readonly CandidateRow[]): CandidateCounts {
  const c: CandidateCounts = { total: rows.length, prop: 0, atmosphere: 0, none: 0, wait: 0, newProps: 0 };
  for (const r of rows) {
    c[r.kind] += 1;
    if (r.kind === "prop" && !r.reuse) c.newProps += 1;
  }
  return c;
}

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "128 titles: 41 props, 20 atmospheres, 12 waiting". */
export function countsLine(c: CandidateCounts): string {
  return `${plural(c.total, "title")}: ${plural(c.prop, "prop")}, ${plural(c.atmosphere, "atmosphere")}, ${c.wait} waiting`;
}

/** 42207 -> "42.2k", 950 -> "950". */
export function compactVotes(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "")}k`;
}
