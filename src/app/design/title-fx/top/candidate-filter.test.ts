import { describe, expect, it } from "vitest";
import { PRESET_IDS } from "@/lib/title-looks/presets";
import { PROP_CANDIDATES } from "@/lib/title-looks/candidates.generated";
import { CANDIDATE_PROPOSALS } from "@/lib/title-looks/candidate-proposals";
import { SKIN_IDS } from "@/lib/title-theme/skins";
import {
  compactVotes,
  countCandidates,
  countsLine,
  DEFAULT_CANDIDATE_FILTER,
  filterCandidates,
  type CandidateFilter,
  type CandidateRow,
} from "./candidate-filter";

function row(over: Partial<CandidateRow>): CandidateRow {
  return {
    key: "movie:1",
    id: 1,
    type: "movie",
    title: "T",
    year: 2000,
    releaseDate: "2000-01-01",
    votes: 10000,
    voteAverage: 7,
    popularity: 20,
    posterPath: null,
    released: true,
    inControlSet: false,
    sources: ["votes"],
    kind: "prop",
    idea: "x",
    effort: "M",
    priority: 2,
    reviewed: true,
    done: false,
    doneAs: null,
    href: "/movie/1/t",
    reuseLabel: null,
    ...over,
  };
}

const ALL: CandidateFilter = { ...DEFAULT_CANDIDATE_FILTER, hideDone: false, keepPopularAbove: 0 };

const rows = [
  row({ key: "movie:1", votes: 30000, popularity: 10, releaseDate: "1999-01-01" }),
  row({ key: "movie:2", votes: 0, popularity: 300, released: false, kind: "wait", releaseDate: "2026-12-18" }),
  row({ key: "tv:3", type: "tv", votes: 8000, popularity: 90, kind: "atmosphere", releaseDate: "2019-05-06" }),
  row({ key: "movie:4", votes: 12000, popularity: 5, kind: "none", done: true, doneAs: "look", releaseDate: "2010-01-01" }),
  row({ key: "movie:5", votes: 500, popularity: 12, kind: "prop", reuse: "web", releaseDate: null }),
];
const keys = (f: Partial<CandidateFilter>) => filterCandidates(rows, { ...ALL, ...f }).map((r) => r.key);

describe("filterCandidates", () => {
  it("sorts by votes, popularity and release", () => {
    expect(keys({})).toEqual(["movie:1", "movie:4", "tv:3", "movie:5", "movie:2"]);
    expect(keys({ sort: "popularity" })).toEqual(["movie:2", "tv:3", "movie:5", "movie:1", "movie:4"]);
    expect(keys({ sort: "release" })).toEqual(["movie:5", "movie:2", "tv:3", "movie:4", "movie:1"]);
  });
  it("applies a strict vote floor", () => {
    expect(keys({ minVotes: 10000 })).toEqual(["movie:1", "movie:4"]);
  });
  it("keeps popular titles under the floor when asked (new releases have few votes)", () => {
    expect(keys({ minVotes: 10000, keepPopularAbove: 60 })).toEqual(["movie:1", "movie:4", "tv:3", "movie:2"]);
  });
  it("filters by type, kind, released and done", () => {
    expect(keys({ type: "tv" })).toEqual(["tv:3"]);
    expect(keys({ kind: "wait" })).toEqual(["movie:2"]);
    expect(keys({ releasedOnly: true })).not.toContain("movie:2");
    expect(keys({ hideDone: true })).not.toContain("movie:4");
  });
  it("does not change its input", () => {
    const before = rows.map((r) => r.key);
    filterCandidates(rows, { ...ALL, sort: "popularity" });
    expect(rows.map((r) => r.key)).toEqual(before);
  });
});

describe("counts", () => {
  it("counts per kind and new builds", () => {
    const c = countCandidates(rows);
    expect(c).toEqual({ total: 5, prop: 2, atmosphere: 1, none: 1, wait: 1, newProps: 1 });
    expect(countsLine(c)).toBe("5 titles: 2 props, 1 atmosphere, 1 waiting");
  });
  it("formats votes", () => {
    expect([compactVotes(950), compactVotes(9215), compactVotes(42207), compactVotes(3000)]).toEqual(["950", "9.2k", "42k", "3k"]);
  });
});

describe("the proposals cover the pool", () => {
  const poolKeys = new Set<string>(PROP_CANDIDATES.map((c) => c.key));
  it("every title in the pool has a proposal with an idea", () => {
    const missing = PROP_CANDIDATES.filter((c) => !CANDIDATE_PROPOSALS[c.key]?.idea.trim()).map((c) => `${c.key} ${c.title}`);
    expect(missing).toEqual([]);
  });
  it("an unreleased title is always 'wait'", () => {
    const wrong = PROP_CANDIDATES.filter((c) => !c.released && CANDIDATE_PROPOSALS[c.key]?.kind !== "wait").map((c) => c.key);
    expect(wrong).toEqual([]);
  });
  it("reuse names a skin, a preset or another title in the pool", () => {
    const known = new Set<string>([...SKIN_IDS, ...PRESET_IDS]);
    const wrong = Object.entries(CANDIDATE_PROPOSALS)
      .filter(([, p]) => p.reuse !== undefined && !known.has(p.reuse) && !poolKeys.has(p.reuse))
      .map(([k, p]) => `${k} -> ${p.reuse}`);
    expect(wrong).toEqual([]);
  });
  it("a title that reuses another title's prop points at a prop", () => {
    const wrong = Object.entries(CANDIDATE_PROPOSALS)
      .filter(([, p]) => p.reuse !== undefined && poolKeys.has(p.reuse) && !["prop", "atmosphere"].includes(CANDIDATE_PROPOSALS[p.reuse]?.kind ?? ""))
      .map(([k]) => k);
    expect(wrong).toEqual([]);
  });
});
