/**
 * The home card primitives: no viewer state in the server HTML (the page is ISR
 * and edge-cached), a poster never prints its title over the art, a backdrop
 * names its film over the scrim, and the viewer's marks appear only after the
 * store hydrates, in the one place each shape keeps them.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useUserStore } from "@/stores/user";
import { BackdropTile, PosterTile } from "./cards";
import type { TileTitle } from "./art";

const FILM: TileTitle = {
  id: 5,
  mediaType: "movie",
  title: "Five",
  href: "/movie/5/five",
  posterPath: "/p.jpg",
  backdropPath: "/b.jpg",
  logoPath: null,
};

beforeEach(() =>
  useUserStore.setState({
    isHydrated: false,
    watchedMovies: new Set(),
    watchlistMovies: new Set(),
    scores: new Map(),
    ratings: new Map(),
    liked: new Set(),
    seriesProgress: new Map(),
  })
);
afterEach(cleanup);

describe("server HTML", () => {
  it("carries no viewer state even with a hydrated store", () => {
    useUserStore.setState({ isHydrated: true, watchedMovies: new Set([5]), scores: new Map([["movie:5", 8]]) });
    const html = renderToString(
      <>
        <PosterTile item={FILM} preview={false} />
        <BackdropTile item={FILM} preview={false} />
      </>
    );
    expect(html).not.toContain("data-personal");
    expect(html).not.toContain("data-viewer-seen");
    expect(html).not.toContain("Watched");
  });
});

describe("PosterTile", () => {
  it("names the film only through the image (the poster shows its title)", () => {
    const { container } = render(<PosterTile item={FILM} preview={false} />);
    expect(container.textContent).toBe("");
    expect(screen.getByRole("img", { name: "Five" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("with a caption, prints the title UNDER the art and leaves the image unnamed", () => {
    render(<PosterTile item={FILM} caption preview={false} />);
    expect(screen.getByText("Five")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Five" })).toBeNull();
  });

  it("shows the scoop after hydration", () => {
    const { container } = render(<PosterTile item={FILM} preview={false} />);
    expect(container.querySelector("[data-personal]")).toBeNull();
    act(() => useUserStore.setState({ isHydrated: true, watchedMovies: new Set([5]) }));
    expect(container.querySelector("[data-viewer-seen]")).not.toBeNull();
    expect(screen.getByText("Watched")).toBeInTheDocument();
  });
});

describe("BackdropTile", () => {
  it("names the film over the scrim (title text when there is no logo), with one link", () => {
    render(<BackdropTile item={FILM} preview={false} />);
    expect(screen.getByRole("heading", { name: "Five" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("puts the viewer's chip top left with a word", () => {
    const { container } = render(<BackdropTile item={FILM} preview={false} />);
    act(() => useUserStore.setState({ isHydrated: true, watchlistMovies: new Set([5]) }));
    const chip = screen.getByText("On your watchlist").parentElement;
    expect(chip?.className).toContain("left-3");
    expect(chip?.className).toContain("top-3");
    expect(container.querySelector("[data-viewer-seen]")).toBeNull();
  });
});
