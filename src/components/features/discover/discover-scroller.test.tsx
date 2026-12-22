import { StrictMode } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { discover } from "@/server/actions/discover";
import type { MovieListItem } from "@/types";
import { DiscoverScroller } from "./discover-scroller";

vi.mock("@/server/actions/discover", () => ({ discover: vi.fn() }));
vi.mock("@/stores/preferences", () => ({
  usePreferencesStore: () => "poster",
  selectCardDisplayMode: () => "poster",
}));
vi.mock("@/components/features/movie/media-card", () => ({
  MediaCard: ({ item }: { item: MovieListItem }) => <span>{item.title}</span>,
  MediaCardSkeleton: () => null,
}));

let intersect: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class {
    constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {}
    observe() {
      intersect = () => this.callback([{ isIntersecting: true }]);
    }
    disconnect() {
      intersect = undefined;
    }
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const params = { media_type: "movie" } as const;
function movie(id: number) {
  return {
    ...params, id, title: `Film ${id}`, poster_path: null, backdrop_path: null,
    vote_average: 0, vote_count: 0, release_date: "", popularity: 0, adult: false,
  };
}
const firstPage = Array.from({ length: 20 }, (_, index) => movie(index + 1));

it("reveals the full seed before loading page two and stops at the last page", async () => {
  vi.mocked(discover).mockResolvedValueOnce({
    page: 2, results: [movie(21)], totalPages: 2, totalResults: 21,
  });
  render(
    <DiscoverScroller
      title="Action"
      params={params}
      initialPage={{ page: 1, results: firstPage, totalPages: 2, totalResults: 21 }}
      initialVisibleCount={10}
    />
  );
  expect(screen.getAllByText(/^Film /)).toHaveLength(10);
  act(() => intersect!());
  expect(screen.getAllByText(/^Film /)).toHaveLength(20);
  expect(discover).not.toHaveBeenCalled();
  await act(async () => {
    intersect!();
    intersect!();
  });
  expect(discover).toHaveBeenCalledExactlyOnceWith({ ...params, page: 2 });
  expect(screen.getAllByText(/^Film /)).toHaveLength(21);
  expect(intersect).toBeUndefined();
});

it("stops at a full first page when the server reports only one page", () => {
  render(
    <DiscoverScroller
      title="Drama"
      params={params}
      initialPage={{ page: 1, results: firstPage, totalPages: 1, totalResults: 20 }}
    />
  );
  act(() => intersect!());
  expect(intersect).toBeUndefined();
  expect(discover).not.toHaveBeenCalled();
});

it("fetches an unseeded row from page one only once under StrictMode", async () => {
  vi.mocked(discover).mockResolvedValueOnce({
    page: 1, results: firstPage, totalPages: 1, totalResults: 20,
  });
  render(
    <StrictMode>
      <DiscoverScroller title="Drama" params={params} />
    </StrictMode>
  );
  await screen.findByText("Film 1");
  // The observer is attached in a passive effect after the cards render.
  await waitFor(() => expect(intersect).toBeTypeOf("function"));
  expect(discover).toHaveBeenCalledExactlyOnceWith({ ...params, page: 1 });
  expect(screen.getAllByText(/^Film /)).toHaveLength(15);
  act(() => intersect!());
  expect(screen.getAllByText(/^Film /)).toHaveLength(20);
  expect(intersect).toBeUndefined();
  expect(discover).toHaveBeenCalledOnce();
});
