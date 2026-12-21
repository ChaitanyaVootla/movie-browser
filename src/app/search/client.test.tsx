import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { enhancedSearch, params } = vi.hoisted(() => ({
  enhancedSearch: vi.fn(),
  params: { value: new URLSearchParams() },
}));
vi.mock("@/server/actions/search", () => ({ enhancedSearch }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => params.value,
  usePathname: () => "/search",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
}));

import { SearchClient } from "./client";

const result = (id: number, mediaType: "movie" | "series", title: string) => ({
  id,
  mediaType,
  title,
  year: "2010",
  genres: mediaType === "movie" ? ["Action"] : ["Drama"],
  voteAverage: 8,
  posterPath: null,
});

function renderClient(query: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SearchClient initialQuery={query} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  cleanup();
  enhancedSearch.mockReset();
  enhancedSearch.mockResolvedValue({
    results: [result(1, "movie", "Inception"), result(2, "series", "Dark")],
    suggestions: [],
    stats: { hybridResultCount: 2, tmdbResultCount: 0 },
    intent: { extractedFilters: {}, cleanedQuery: "inc" },
  });
});

describe("SearchClient (after the module split)", () => {
  it("never spends on a description URL, edits, or switching tabs", async () => {
    params.value = new URLSearchParams("semantic=1&q=space");
    renderClient("space");
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "a stranded astronaut" } });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(enhancedSearch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Find" }));
    await screen.findByRole("tab", { name: "Movies" });
    expect(enhancedSearch).toHaveBeenCalledWith({
      query: "a stranded astronaut",
      page: 1,
      semantic: true,
    });
    fireEvent.click(screen.getByRole("tab", { name: "Movies" }));
    fireEvent.change(input, { target: { value: "a new story" } });
    expect(enhancedSearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Dark")).not.toBeInTheDocument();
  });

  it("counts filtered matches across tabs and removes a genre with the panel closed", async () => {
    params.value = new URLSearchParams("q=inc&type=movie");
    renderClient("inc");
    fireEvent.click(await screen.findByRole("button", { name: "Filters" }));
    expect(screen.getByLabelText("Year Range")).toBeInTheDocument();
    expect(screen.getByLabelText("Minimum Rating")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Drama" }));
    expect(screen.getByRole("tab", { name: /All/ })).toHaveTextContent("1");
    expect(screen.getByText("No matches with these filters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Drama filter" }));
    expect(screen.getByRole("tab", { name: /All/ })).toHaveTextContent("2");
    expect(screen.getByRole("tab", { name: "Movies" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByText("Inception").length).toBeGreaterThan(0);
    expect(enhancedSearch).toHaveBeenCalledTimes(1);
  });

  it("shows a recoverable error instead of empty results", async () => {
    params.value = new URLSearchParams();
    enhancedSearch.mockRejectedValueOnce(new Error("offline"));
    renderClient("test");
    expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
    fireEvent.click(screen.getByText("Try again"));
    await screen.findByRole("tab", { name: "Movies" });
  });
  it("restores the type tab from ?type= and keeps the URL in place", async () => {
    params.value = new URLSearchParams("q=inc&type=movie");
    window.history.replaceState(null, "", "/search?q=inc&type=movie");
    const before = window.history.length;
    renderClient("inc");
    const movies = await screen.findByRole("tab", { name: /Movies/ });
    expect(movies).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Dark")).not.toBeInTheDocument();
    expect(screen.getAllByText("Inception").length).toBeGreaterThan(0);
    await waitFor(() => expect(window.location.search).toBe("?q=inc&type=movie"));
    expect(window.history.length).toBe(before); // replaceState, never push
    expect(enhancedSearch).toHaveBeenCalledWith({ query: "inc", page: 1, semantic: false });
  });

  it("defaults to All when ?type is missing or junk", async () => {
    params.value = new URLSearchParams("q=inc&type=nope");
    window.history.replaceState(null, "", "/search?q=inc&type=nope");
    renderClient("inc");
    const all = await screen.findByRole("tab", { name: /All/ });
    expect(all).toHaveAttribute("aria-selected", "true");
  });
});
