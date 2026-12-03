/* eslint-disable @next/next/no-img-element */
/**
 * Tonight's pick and the viewer's state on the home sections: nothing personal
 * in the server HTML (the page is ISR- and edge-cached), the swap away from a
 * watched pick, and the swap staying put afterwards.
 */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/features/media/title-actions/title-actions", () => ({
  TitleActions: () => null,
}));
const getHomePickTopUp = vi.fn<(input: { exclude: number[]; count: number }) => Promise<HomeFeature[]>>();
vi.mock("@/server/actions/home-picks", () => ({
  getHomePickTopUp: async (input: { exclude: number[]; count: number }) => ({
    ok: true,
    items: await getHomePickTopUp(input),
  }),
}));

import { useUserStore, type SeriesProgressClient } from "@/stores/user";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { DailyPick } from "./daily-pick";
// Load the (mocked) action module up front: the hook imports it lazily, and a
// first real module load would outlast fake timers.
import "@/server/actions/home-picks";
import { TOP_UP_DEADLINE_MS, TOP_UP_RETRY_MS, resetPicksTopUp } from "./picks-top-up";
import type { HomeFeature } from "./types";

function feature(id: number, title: string): HomeFeature {
  return {
    id,
    mediaType: "movie",
    title,
    href: `/movie/${id}/x`,
    posterPath: `/p${id}.jpg`,
    backdropPath: `/b${id}.jpg`,
    date: "2020-01-01",
    rating: 8,
    votes: 1000,
    genres: ["Drama"],
    oneLiner: `${title} one-liner`,
    runtime: 120,
    logoPath: null,
    director: "",
    cast: [],
    streaming: [],
    rentOrBuy: [],
    ratings: [],
  };
}

const PICK = feature(1, "First Film");
const ALTS = [feature(2, "Second Film"), feature(3, "Third Film"), feature(4, "Fourth Film"), feature(5, "Fifth Film")];

function setStore(partial: Partial<ReturnType<typeof useUserStore.getState>>) {
  useUserStore.setState({
    isHydrated: false,
    watchedMovies: new Set(),
    watchlistMovies: new Set(),
    watchlistSeries: new Set(),
    scores: new Map(),
    ratings: new Map(),
    liked: new Set(),
    seriesProgress: new Map(),
    ...partial,
  });
}

const state = (container: HTMLElement) =>
  container.querySelector("[data-pick-state]")?.getAttribute("data-pick-state");

const pickId = (container: HTMLElement) =>
  container.querySelector("article[data-pick-id]")?.getAttribute("data-pick-id");

beforeEach(() => {
  setStore({});
  resetPicksTopUp();
  getHomePickTopUp.mockReset();
  getHomePickTopUp.mockResolvedValue([]);
});

/** A tile with marks: the art box, the image, then `ViewerMarks`. */
function Art({ id, mediaType }: { id: number; mediaType: "movie" | "tv" }) {
  return (
    <span className="group relative block">
      <img src="/x.jpg" alt="" />
      <ViewerMarks id={id} mediaType={mediaType} />
    </span>
  );
}
afterEach(cleanup);

describe("server HTML carries no viewer state", () => {
  it("renders the day's pick and no marks even with a hydrated store", () => {
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2]), watchlistMovies: new Set([3]) });
    const html = renderToString(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    expect(html).toContain('data-pick-id="1"');
    expect(html).not.toContain("data-personal");
    expect(html).not.toContain("grayscale");
  });

  it("ViewerMarks renders nothing on the server", () => {
    setStore({ isHydrated: true, watchedMovies: new Set([7]) });
    const html = renderToString(<Art id={7} mediaType="movie" />);
    // (React 19 also hoists an image preload link ahead of it.)
    expect(html).toContain('<span class="group relative block"><img src="/x.jpg" alt=""/></span>');
    expect(html).not.toContain("data-personal");
    expect(html).not.toContain("data-viewer-seen");
  });
});

describe("on the client", () => {
  it("shows nothing personal until the store has hydrated", () => {
    setStore({ isHydrated: false, watchedMovies: new Set([7]) });
    const { container } = render(<Art id={7} mediaType="movie" />);
    expect(container.querySelector("[data-personal]")).toBeNull();
    act(() => useUserStore.setState({ isHydrated: true }));
    expect(screen.getByText("Watched")).toBeInTheDocument();
    expect(container.querySelector("[data-viewer-seen]")).not.toBeNull();
  });

  it("shows series progress, not a watched flag", () => {
    setStore({
      isHydrated: true,
      seriesProgress: new Map<number, SeriesProgressClient>([[9, { pct: 40, watched: 4, total: 10, status: "WATCHING" }]]),
    });
    const { container } = render(<Art id={9} mediaType="tv" />);
    expect(container.querySelector("[data-personal]")).not.toBeNull();
    expect(container.querySelector("[data-viewer-seen]")).toBeNull();
    expect(screen.queryByText("Watched")).toBeNull();
  });

  it("keeps the pick for a guest or a viewer who has not seen it", () => {
    setStore({ isHydrated: true });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    expect(pickId(container)).toBe("1");
  });

  it("swaps a watched pick for the first unseen one, after hydration, topping up when short", async () => {
    getHomePickTopUp.mockResolvedValue([feature(11, "Eleventh Film"), feature(12, "Twelfth Film")]);
    setStore({ isHydrated: false, watchedMovies: new Set([1, 2]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    expect(pickId(container)).toBe("1");
    act(() => useUserStore.setState({ isHydrated: true }));
    // Two unseen of four: held (invisible, same box) until the top-up answers.
    await waitFor(() => expect(pickId(container)).toBe("3"));
    const call = getHomePickTopUp.mock.calls[0][0];
    expect(call.exclude).toEqual(expect.arrayContaining([1, 2, 3, 4, 5]));
    // "Also tonight" keeps only films this viewer has not seen either.
    expect(screen.queryByLabelText("First Film")).toBeNull();
    expect(screen.queryByLabelText("Second Film")).toBeNull();
    expect(screen.getAllByLabelText("Fourth Film").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Eleventh Film").length).toBeGreaterThan(0);
  });

  it("skips a pick the viewer thumbed down or rated low", async () => {
    setStore({ isHydrated: true, ratings: new Map([["movie:1", -1]]), scores: new Map([["movie:2", 3]]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await waitFor(() => expect(pickId(container)).toBe("3"));
  });

  it("does not swap again when the viewer marks the shown pick watched", () => {
    setStore({ isHydrated: true });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    expect(pickId(container)).toBe("1");
    act(() => useUserStore.setState({ watchedMovies: new Set([1]) }));
    expect(pickId(container)).toBe("1");
    expect(getHomePickTopUp).not.toHaveBeenCalled();
  });

  it("never shows a pick the viewer has seen: a top-up with nothing unseen removes the card (exhausted)", async () => {
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await waitFor(() => expect(getHomePickTopUp).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(pickId(container)).toBeUndefined());
    expect(state(container)).toBe("exhausted");
  });

  it("never asks for a top-up for a guest", async () => {
    setStore({ isHydrated: false });
    render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await new Promise((r) => setTimeout(r, 10));
    expect(getHomePickTopUp).not.toHaveBeenCalled();
  });
});

describe("the top-up failing is not the same as nothing left (regression, Dec 3 2026)", () => {
  afterEach(() => vi.useRealTimers());

  /** Let the effects, the lazy import, the retry pause and the deadline play out. */
  async function flush(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  it("(a) rejected twice: keeps the unseen films, says failed, never deletes them", async () => {
    vi.useFakeTimers();
    getHomePickTopUp.mockRejectedValue(new Error("tunnel down"));
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await flush(TOP_UP_RETRY_MS + 100);
    expect(getHomePickTopUp).toHaveBeenCalledTimes(2);
    expect(state(container)).toBe("failed");
    expect(pickId(container)).toBe("3");
  });

  it("(a) timed out twice with every day's film seen: the slot is empty but marked failed, and a later answer still lands", async () => {
    vi.useFakeTimers();
    let answer: (v: HomeFeature[]) => void = () => undefined;
    getHomePickTopUp.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await flush(1);
    // Held invisibly while the first attempt runs.
    expect(state(container)).toBe("pending");
    await flush(TOP_UP_DEADLINE_MS * 2 + TOP_UP_RETRY_MS + 100);
    expect(state(container)).toBe("failed");
    expect(pickId(container)).toBeUndefined();
    await act(async () => answer([feature(11, "Eleventh Film")]));
    expect(state(container)).toBe("topped-up");
    expect(pickId(container)).toBe("11");
  });

  it("(a) a first failure is retried once and the retry fills the card", async () => {
    vi.useFakeTimers();
    getHomePickTopUp.mockRejectedValueOnce(new Error("recompiling")).mockResolvedValueOnce([feature(11, "Eleventh Film")]);
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await flush(TOP_UP_RETRY_MS + 100);
    expect(getHomePickTopUp).toHaveBeenCalledTimes(2);
    expect(state(container)).toBe("topped-up");
    expect(pickId(container)).toBe("11");
  });

  it("(b) fewer than needed: shows what there is (topped-up)", async () => {
    getHomePickTopUp.mockResolvedValue([feature(11, "Eleventh Film")]);
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await waitFor(() => expect(state(container)).toBe("topped-up"));
    expect(pickId(container)).toBe("11");
  });

  it("(c) navigating away and back reuses the answer: one request per session", async () => {
    getHomePickTopUp.mockResolvedValue([feature(11, "Eleventh Film")]);
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const first = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await waitFor(() => expect(pickId(first.container)).toBe("11"));
    first.unmount();
    const second = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await waitFor(() => expect(pickId(second.container)).toBe("11"));
    expect(getHomePickTopUp).toHaveBeenCalledTimes(1);
  });

  it("(d) a remount after a failure (hot reload, navigation back) tries again", async () => {
    vi.useFakeTimers();
    getHomePickTopUp.mockRejectedValue(new Error("down"));
    setStore({ isHydrated: true, watchedMovies: new Set([1, 2, 3, 4, 5]) });
    const first = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await flush(TOP_UP_RETRY_MS + 100);
    expect(state(first.container)).toBe("failed");
    first.unmount();
    getHomePickTopUp.mockReset();
    getHomePickTopUp.mockResolvedValue([feature(11, "Eleventh Film")]);
    const second = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    await flush(10);
    expect(getHomePickTopUp).toHaveBeenCalledTimes(1);
    expect(state(second.container)).toBe("topped-up");
    expect(pickId(second.container)).toBe("11");
  });

  it("guests and the server HTML say default", () => {
    setStore({ isHydrated: false });
    const { container } = render(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />);
    expect(state(container)).toBe("default");
    expect(renderToString(<DailyPick item={PICK} alternates={ALTS} ssrDay="2026-12-03" />)).toContain(
      'data-pick-state="default"'
    );
  });
});
