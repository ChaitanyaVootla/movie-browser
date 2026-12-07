/**
 * Numeric fields that are 0 must render nothing. `{item.runtime && …}` with
 * runtime 0 printed a bare "0" in the details sidebar of every unreleased film
 * (Spider-Man: Beyond the Spider-Verse, Dec 2026); budget/revenue and
 * seasons/episodes had the same `(0 || 0) && …` shape.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MovieOverviewProps, SeriesOverviewProps } from "@/types/client-props";
import { MediaOverview } from "./media-overview";

vi.mock("@/hooks/use-is-admin", () => ({ useIsAdmin: () => false }));

afterEach(cleanup);

/** Text nodes that are exactly "0", anywhere in the tree. */
function strayZeros(root: HTMLElement): number {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let count = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim() === "0") count++;
  }
  return count;
}

describe("MediaOverview zero-valued fields", () => {
  it("prints no '0' for a film with runtime, budget and revenue of 0", () => {
    const movie: MovieOverviewProps = {
      id: 911916,
      title: "Spider-Man: Beyond the Spider-Verse",
      overview: "Miles Morales returns.",
      topCast: [],
      status: "In Production",
      release_date: "2027-06-16",
      runtime: 0,
      budget: 0,
      revenue: 0,
    };
    const { container } = render(<MediaOverview item={movie} mediaType="movie" ssrDay="2026-12-07" />);
    expect(strayZeros(container)).toBe(0);
    expect(container.textContent).not.toContain("Runtime");
    expect(container.textContent).not.toContain("Budget");
  });

  it("prints no '0' for a series with 0 seasons and 0 episodes", () => {
    const series: SeriesOverviewProps = {
      id: 1,
      name: "Upcoming Show",
      overview: "Soon.",
      topCast: [],
      number_of_seasons: 0,
      number_of_episodes: 0,
    };
    const { container } = render(<MediaOverview item={series} mediaType="series" ssrDay="2026-12-07" />);
    expect(strayZeros(container)).toBe(0);
  });

  it("still shows a real runtime", () => {
    const movie: MovieOverviewProps = {
      id: 1,
      title: "Interstellar",
      overview: "Space.",
      topCast: [],
      runtime: 169,
    };
    const { container } = render(<MediaOverview item={movie} mediaType="movie" ssrDay="2026-12-07" />);
    expect(container.textContent).toContain("2h 49m");
  });
});
