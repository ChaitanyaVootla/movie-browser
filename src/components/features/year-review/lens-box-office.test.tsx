/**
 * The box office opens with the #1 film as a lead card (with its one-liner) and
 * the bar list starts at rank 2, on the lens page and on the hub.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BoxOfficeData, BoxOfficeRow } from "@/server/services/year-metrics";
import { HUB_ROWS, BoxOfficeLens } from "./lens-box-office";

function row(rank: number): BoxOfficeRow {
  return {
    id: 1000 + rank,
    mediaType: "movie",
    title: `Film ${rank}`,
    href: `/movie/${1000 + rank}/film-${rank}`,
    posterPath: `/p${rank}.jpg`,
    backdropPath: `/b${rank}.jpg`,
    score: 7,
    votes: 500,
    date: "2025-05-01",
    revenue: 3_000_000_000 - rank * 100_000_000,
    budget: rank === 1 ? 200_000_000 : null,
    multiple: rank === 1 ? 14 : null,
  };
}

function data(count: number): BoxOfficeData {
  const rows = Array.from({ length: count }, (_, i) => row(i + 1));
  const total = rows.reduce((sum, r) => sum + r.revenue, 0);
  return {
    rows,
    excluded: 0,
    total,
    topFiveShare: 0.5,
    returns: { sample: 0, best: [], worst: [] },
  };
}

function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

const hooks = {
  "movie:1001": "Hook for the first",
  "movie:1002": "Hook for the second",
  "movie:1003": "Hook for the third",
  "movie:1004": "Hook for the fourth",
};

describe("BoxOfficeLens", () => {
  const html = renderToStaticMarkup(<BoxOfficeLens year={2025} data={data(25)} hooks={hooks} />);

  it("puts the #1 film in a lead card before the list, which starts at 2", () => {
    const lead = html.indexOf("data-lead-title");
    const list = html.indexOf('<ol start="2"');
    expect(lead).toBeGreaterThan(-1);
    expect(list).toBeGreaterThan(lead);
    expect(count(html, "data-lead-title")).toBe(1);
    // Film 1 is the lead only; the list's first rank numeral is 2.
    expect(html.slice(list)).not.toContain(">Film 1<");
    expect(html.slice(list)).toMatch(/aria-hidden="true">2<\/span>/);
    expect(html).toContain("$2.9B worldwide gross, $200M budget, 14× return");
  });

  it("keeps the one-liners on ranks 1 to 3 only", () => {
    expect(count(html, "data-hook=")).toBe(3);
    expect(html).toContain("Hook for the first");
    expect(html).toContain("Hook for the third");
    expect(html).not.toContain("Hook for the fourth");
  });

  it("on the hub, shows the lead and HUB_ROWS list rows before Show all", () => {
    const hub = renderToStaticMarkup(
      <BoxOfficeLens year={2025} data={data(25)} hooks={hooks} depth="hub" />
    );
    expect(count(hub, "data-lead-title")).toBe(1);
    expect(count(hub, "data-rest=")).toBe(25 - 1 - HUB_ROWS);
    expect(hub).toContain("Show all 25 films");
  });

  it("renders a lone film as the lead card with no list", () => {
    const one = renderToStaticMarkup(<BoxOfficeLens year={2025} data={data(1)} hooks={{}} />);
    expect(count(one, "data-lead-title")).toBe(1);
    expect(one).not.toContain("<ol");
    expect(one).not.toContain("data-hook");
  });
});
