/**
 * The Watch pill's empty state. Most one-visit users landed on a title with no
 * streaming option, where the pill used to vanish without a word. Pinned here:
 * it now says so, stays out of the way when a release pill already explains
 * why, and links to similar titles only when the page has them.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WatchOptions } from "./watch-options";
import { useUserStore } from "@/stores/user";

vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackWatchClick: vi.fn() }) }));

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const EMPTY = { options: [], sourceCountry: "IN", isFromFallback: false };
const item = { id: 1, title: "A Film" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(at(2026, 12, 21));
  useUserStore.setState({ countryOverride: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("WatchOptions with no option", () => {
  it("says there is nothing to stream for a released title", () => {
    render(
      <WatchOptions
        watchOptions={EMPTY}
        item={item}
        isMovie
        release={{ mediaType: "movie", date: "2024-03-01", status: "Released", ssrDay: "2026-12-21" }}
      />
    );
    expect(screen.getByTestId("watch-options-empty").textContent).toContain(
      "No streaming options yet"
    );
    expect(screen.queryByRole("button", { name: /similar titles/i })).toBeNull();
  });

  it("scrolls to the similar titles when the page has them", () => {
    const target = document.createElement("div");
    target.id = "similar";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    render(
      <WatchOptions
        watchOptions={EMPTY}
        item={item}
        isMovie
        release={{ mediaType: "movie", date: "2024-03-01", status: "Released", ssrDay: "2026-12-21" }}
        similarAnchorId="similar"
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /similar titles/i }));
    expect(target.scrollIntoView).toHaveBeenCalled();
    target.remove();
  });

  it("stays silent when the title is not out yet (the Coming pill says it)", () => {
    render(
      <WatchOptions
        watchOptions={EMPTY}
        item={item}
        isMovie
        release={{ mediaType: "movie", date: "2027-02-01", status: "Post Production", ssrDay: "2026-12-21" }}
      />
    );
    expect(screen.queryByTestId("watch-options-empty")).toBeNull();
  });

  it("stays silent for a recent film that is in theaters", () => {
    render(
      <WatchOptions
        watchOptions={EMPTY}
        item={item}
        isMovie
        release={{ mediaType: "movie", date: "2026-12-12", status: "Released", ssrDay: "2026-12-21" }}
      />
    );
    expect(screen.queryByTestId("watch-options-empty")).toBeNull();
  });

  it("keeps the old behaviour (nothing) when the caller passes no release facts", () => {
    render(<WatchOptions watchOptions={EMPTY} item={item} isMovie />);
    expect(screen.queryByTestId("watch-options-empty")).toBeNull();
  });
});
