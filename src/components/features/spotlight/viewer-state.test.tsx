/**
 * The viewer's own state on the Spotlight pages appears only after the user
 * store hydrates, so the ISR HTML (and the first client render) carry none of it.
 */
import { act, cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { useUserStore } from "@/stores/user";
import { SeenCount, SeenTag, TitleArtMark } from "./viewer-state";

const FILM = "/movie/10/a-film";
const SHOW = "/series/20/a-show";
const OTHER = "/movie/11/not-seen";

function hydrateWith(): void {
  act(() => {
    useUserStore.setState({
      isHydrated: true,
      watchedMovies: new Set([10]),
      seriesProgress: new Map([[20, { watched: 3, total: 10, pct: 30, status: "WATCHING" }]]),
      scores: new Map([["movie:10", 8]]),
      liked: new Set(["movie:10"]),
    });
  });
}

afterEach(() => {
  cleanup();
  useUserStore.getState().reset();
});

function Islands() {
  return (
    <div>
      <span className="relative block">
        <TitleArtMark href={FILM} />
      </span>
      <span className="relative block">
        <TitleArtMark href={SHOW} variant="thumb" />
      </span>
      <SeenTag href={FILM} />
      <SeenTag href={SHOW} />
      <SeenCount hrefs={[FILM, SHOW, OTHER]} />
    </div>
  );
}

describe("viewer state islands", () => {
  it("render nothing on the server", () => {
    const html = renderToStaticMarkup(<Islands />);
    expect(html).not.toContain("data-viewer");
    expect(html).not.toContain("Watched");
  });

  it("render nothing before the store hydrates, even with data in it", () => {
    useUserStore.setState({ watchedMovies: new Set([10]) });
    const { container } = render(<Islands />);
    expect(container.querySelector("[data-viewer-seen]")).toBeNull();
    expect(container.querySelector("[data-viewer-tag]")).toBeNull();
    expect(container.querySelector("[data-viewer-count]")).toBeNull();
  });

  it("mark the seen film, the started series and the count once hydrated", () => {
    const { container } = render(<Islands />);
    hydrateWith();
    // Only the film is seen: one greyscale layer.
    expect(container.querySelectorAll("[data-viewer-seen]")).toHaveLength(1);
    // The card variant shows the score cluster.
    expect(container.textContent).toContain("Your rating: 8 out of 10, loved");
    const tags = [...container.querySelectorAll("[data-viewer-tag]")].map((n) => n.textContent);
    expect(tags[0]).toContain("Seen");
    expect(tags[1]).toContain("Watching, 30%");
    expect(container.querySelector("[data-viewer-count]")?.textContent).toBe(
      "You have seen 1 of 3."
    );
  });

  it("say nothing to a viewer who has seen none of the list", () => {
    const { container } = render(<SeenCount hrefs={[OTHER]} />);
    hydrateWith();
    expect(container.querySelector("[data-viewer-count]")).toBeNull();
  });
});
