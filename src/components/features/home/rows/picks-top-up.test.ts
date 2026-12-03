/** A server-side failure (`ok: false`) is retried, never read as "nothing left". */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewerHistory } from "@/components/features/media/viewer-state";
import type { HomeFeature } from "./types";

const action = vi.fn<() => Promise<{ ok: boolean; items: HomeFeature[] }>>();
vi.mock("@/server/actions/home-picks", () => ({ getHomePickTopUp: () => action() }));

// Load the (mocked) action module up front: the hook imports it lazily, and a
// first real module load would outlast fake timers.
import "@/server/actions/home-picks";
import { TOP_UP_RETRY_MS, resetPicksTopUp, usePicksTopUp } from "./picks-top-up";

const history = {
  watchedMovies: new Set<number>(),
  seriesProgress: new Map(),
  watched: () => false,
  disliked: () => false,
  seenOrDislikedMovieIds: () => [1, 2],
} as ViewerHistory;

afterEach(() => {
  vi.useRealTimers();
  resetPicksTopUp();
  action.mockReset();
});

describe("usePicksTopUp", () => {
  it("retries an ok:false answer and takes the retry's items", async () => {
    vi.useFakeTimers();
    action
      .mockResolvedValueOnce({ ok: false, items: [] })
      .mockResolvedValueOnce({ ok: true, items: [{ id: 9 } as HomeFeature] });
    const { result } = renderHook(() => usePicksTopUp(history, true, [3]));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TOP_UP_RETRY_MS + 100);
    });
    expect(action).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("done");
    expect(result.current.items.map((i) => i.id)).toEqual([9]);
  });

  it("ends `failed`, not `done` with nothing, after two ok:false answers", async () => {
    vi.useFakeTimers();
    action.mockResolvedValue({ ok: false, items: [] });
    const { result } = renderHook(() => usePicksTopUp(history, true, []));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TOP_UP_RETRY_MS + 100);
    });
    expect(result.current.status).toBe("failed");
  });

  it("never asks without history or when nothing is short", async () => {
    renderHook(() => usePicksTopUp(null, true, []));
    renderHook(() => usePicksTopUp(history, false, []));
    await act(async () => undefined);
    expect(action).not.toHaveBeenCalled();
  });
});
