/**
 * A title page's Similar / Recommended rows show every related title, seen or not.
 *
 * BUG (found 30 Dec 2026): once the user store hydrated, the rows dropped
 * everything the viewer had watched or disliked. The list holds about 15 titles,
 * so for a signed-in viewer who has seen a lot it came out empty or nearly so.
 * Watched titles stay, in place, with the cards' own marks (greyed art).
 */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/actions/hover-card", () => ({
  getHoverCardData: vi.fn(() => Promise.resolve(null)),
}));
vi.mock("@/components/features/hover-card/lazy-preview-body", () => ({
  preloadPreviewBody: vi.fn(),
  LazyPreviewBody: () => null,
}));
vi.mock("@/hooks/use-analytics", () => ({
  useAnalytics: () => ({ trackAction: vi.fn() }),
}));

import { SimilarSectionClient } from "./similar-section-client";
import { useUserStore } from "@/stores/user";

const movie = (id: number, vote_average = 7.5) => ({
  id,
  title: `Movie ${id}`,
  poster_path: `/p${id}.jpg`,
  backdrop_path: `/b${id}.jpg`,
  vote_average,
  vote_count: 500,
  popularity: 10,
  adult: false,
  release_date: "2010-07-16",
  media_type: "movie" as const,
});

const ids = (root: HTMLElement) => [
  ...new Set(
    [...root.querySelectorAll('a[href^="/movie/"]')].map((a) =>
      Number(a.getAttribute("href")!.split("/")[2])
    )
  ),
];

const show = () =>
  render(
    <SimilarSectionClient
      embeddingSimilar={[]}
      recommendations={[movie(1), movie(2), movie(3), movie(4, 3.9)]}
      similar={[]}
      mediaType="movie"
      hasEmbeddingResults={false}
    />
  ).container;

beforeEach(() => {
  useUserStore.setState({
    isHydrated: true,
    watchedMovies: new Set(),
    watchlistMovies: new Set(),
    watchlistSeries: new Set(),
    ratings: new Map(),
    scores: new Map(),
  });
});
afterEach(cleanup);

describe("SimilarSectionClient", () => {
  it("keeps watched and disliked titles, in the list's order", () => {
    useUserStore.setState({
      watchedMovies: new Set([1, 2]),
      scores: new Map([["movie:3", 2]]),
    });
    expect(ids(show())).toEqual([1, 2, 3]);
  });

  it("greys a watched title's art, and only that one", () => {
    useUserStore.setState({ watchedMovies: new Set([2]) });
    const root = show();
    const greyed = (id: number) =>
      root
        .querySelector(`a[href^="/movie/${id}/"] img, a[href="/movie/${id}"] img`)!
        .classList.contains("grayscale");
    expect([1, 2, 3].map(greyed)).toEqual([false, true, false]);
  });

  it("does not lose a card when the viewer marks it watched on the page", () => {
    const root = show();
    act(() => useUserStore.setState({ watchedMovies: new Set([1]) }));
    expect(ids(root)).toEqual([1, 2, 3]);
  });
});
