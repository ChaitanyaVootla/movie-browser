/**
 * Our picks drop the viewer's watched and disliked titles in ONE pass when the
 * store hydrates, never before (server HTML), never card by card afterwards, and
 * not at all this visit if the pointer was already in the row.
 */
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useUserStore } from "@/stores/user";
import type { HomeFeature } from "./types";

const getHomePickTopUp = vi.fn<(input: { exclude: number[]; count: number }) => Promise<HomeFeature[]>>();
vi.mock("@/server/actions/home-picks", () => ({
  getHomePickTopUp: async (input: { exclude: number[]; count: number }) => ({
    ok: true,
    items: await getHomePickTopUp(input),
  }),
}));

import { usePickRow, useViewerRow } from "./use-viewer-row";
// Load the (mocked) action module up front: the hook imports it lazily, and a
// first real module load would outlast fake timers.
import "@/server/actions/home-picks";
import { TOP_UP_RETRY_MS, resetPicksTopUp } from "./picks-top-up";

const feature = (id: number) => ({ id, mediaType: "movie" as const }) as HomeFeature;
const OPTS = { show: 10, topUpBelow: 6, hideBelow: 4 };

const ITEMS = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, mediaType: "movie" as const }));
const ids = (xs: { id: number }[]) => xs.map((x) => x.id);

beforeEach(() =>
  useUserStore.setState({
    isHydrated: false,
    watchedMovies: new Set([1, 2]),
    ratings: new Map([["movie:3", -1]]),
    scores: new Map(),
    seriesProgress: new Map(),
  })
);
afterEach(cleanup);

describe("useViewerRow", () => {
  it("shows the first ten, unfiltered, until the store hydrates; then filters once", () => {
    const { result } = renderHook(() => useViewerRow(ITEMS, 10));
    expect(ids(result.current.visible)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    act(() => useUserStore.setState({ isHydrated: true }));
    expect(ids(result.current.visible)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    // Marking another one watched later does not pull it out from under the viewer.
    act(() => useUserStore.setState({ watchedMovies: new Set([1, 2, 4]) }));
    expect(ids(result.current.visible)[0]).toBe(4);
  });

  it("marks in place instead when the pointer was already in the row", () => {
    const { result } = renderHook(() => useViewerRow(ITEMS, 10));
    act(() => result.current.rowProps.onPointerEnter?.());
    act(() => useUserStore.setState({ isHydrated: true }));
    expect(ids(result.current.visible)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("usePickRow (Streaming now)", () => {
  beforeEach(() => {
    resetPicksTopUp();
    getHomePickTopUp.mockReset();
  });

  it("tops a short row up after the pick card's reserve (five), in one settle", async () => {
    getHomePickTopUp.mockResolvedValue([101, 102, 103, 104, 105, 106, 107, 108].map(feature));
    const items = [1, 2, 3, 4, 5, 6].map(feature);
    useUserStore.setState({ watchedMovies: new Set([1, 2, 3, 4]), ratings: new Map() });
    const { result } = renderHook(() => usePickRow(items, OPTS));
    expect(ids(result.current.visible ?? [])).toEqual([1, 2, 3, 4, 5, 6]);
    act(() => useUserStore.setState({ isHydrated: true }));
    // While the top-up is in flight the default stays.
    expect(ids(result.current.visible ?? [])).toEqual([1, 2, 3, 4, 5, 6]);
    await waitFor(() => expect(ids(result.current.visible ?? [])).toEqual([5, 6, 106, 107, 108]));
    expect(getHomePickTopUp).toHaveBeenCalledTimes(1);
    expect(getHomePickTopUp.mock.calls[0][0].exclude).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6]));
  });

  it("hides the row when even the top-up leaves too few", async () => {
    getHomePickTopUp.mockResolvedValue([101, 102, 103, 104, 105].map(feature));
    const items = [1, 2, 3].map(feature);
    useUserStore.setState({ watchedMovies: new Set([1, 2]), ratings: new Map(), isHydrated: true });
    const { result } = renderHook(() => usePickRow(items, OPTS));
    await waitFor(() => expect(result.current.visible).toBeNull());
  });

  it("asks nothing when enough unseen films are left", () => {
    const items = Array.from({ length: 12 }, (_, i) => feature(i + 1));
    useUserStore.setState({ watchedMovies: new Set([1]), ratings: new Map(), isHydrated: true });
    const { result } = renderHook(() => usePickRow(items, OPTS));
    expect(result.current.visible?.length).toBe(10);
    expect(getHomePickTopUp).not.toHaveBeenCalled();
  });

  it("states: pending while in flight, then topped-up", async () => {
    let answer: (v: HomeFeature[]) => void = () => undefined;
    getHomePickTopUp.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const items = [1, 2, 3, 4, 5, 6].map(feature);
    useUserStore.setState({ watchedMovies: new Set([1, 2, 3, 4]), ratings: new Map(), isHydrated: true });
    const { result } = renderHook(() => usePickRow(items, OPTS));
    await waitFor(() => expect(getHomePickTopUp).toHaveBeenCalled());
    expect(result.current.state).toBe("pending");
    await act(async () => answer([101, 102, 103, 104, 105, 106, 107, 108].map(feature)));
    expect(result.current.state).toBe("topped-up");
  });

  it("a failed top-up never deletes the row: the default stays, marked failed", async () => {
    vi.useFakeTimers();
    try {
      getHomePickTopUp.mockRejectedValue(new Error("down"));
      const items = [1, 2, 3, 4, 5, 6].map(feature);
      useUserStore.setState({ watchedMovies: new Set([1, 2, 3, 4]), ratings: new Map(), isHydrated: true });
      const { result } = renderHook(() => usePickRow(items, OPTS));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(TOP_UP_RETRY_MS + 100);
      });
      expect(getHomePickTopUp).toHaveBeenCalledTimes(2);
      expect(result.current.state).toBe("failed");
      // Two unseen is under the hide floor (4): the default row (marked in place) rather than nothing.
      expect(ids(result.current.visible ?? [])).toEqual([1, 2, 3, 4, 5, 6]);
    } finally {
      vi.useRealTimers();
    }
  });
});
