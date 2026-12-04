import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { LibrarySectionNav, LibraryTitle } from "./library-nav";

describe("LibraryTitle", () => {
  it("is a plain h1 on the overview", () => {
    render(<LibraryTitle />);
    expect(screen.getByRole("heading", { level: 1, name: "Library" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });

  it("is a breadcrumb on a section: Library links up, the section is the h1", () => {
    render(<LibraryTitle section="watchlist" />);
    const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumb).getByRole("link", { name: "Library" })).toHaveAttribute("href", "/library");
    expect(within(crumb).getByRole("heading", { level: 1, name: "Watchlist" })).toBeInTheDocument();
  });
});

describe("LibrarySectionNav", () => {
  it("links every section by path, marks the current one, and shows known counts", () => {
    render(<LibrarySectionNav active="ratings" counts={{ watchlist: 34, watched: 0, ratings: null }} />);
    const nav = screen.getByRole("navigation", { name: "Library sections" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/library/watching",
      "/library/watchlist",
      "/library/watched",
      "/library/ratings",
    ]);
    expect(within(nav).getByRole("link", { name: /Ratings/ })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /Watchlist/ })).toHaveTextContent("Watchlist34");
    // 0 is a count worth showing; null (still loading) is not.
    expect(within(nav).getByRole("link", { name: /Watched/ })).toHaveTextContent("Watched0");
    expect(within(nav).getByRole("link", { name: /Ratings/ })).toHaveTextContent(/^Ratings$/);
  });

  it("adds Diary and Stats only when asked (the overview)", () => {
    const { rerender } = render(<LibrarySectionNav />);
    expect(screen.queryByRole("link", { name: "Diary" })).toBeNull();
    rerender(<LibrarySectionNav extras />);
    expect(screen.getByRole("link", { name: "Diary" })).toHaveAttribute("href", "/diary");
    expect(screen.getByRole("link", { name: "Stats" })).toHaveAttribute("href", "/stats");
  });
});
