import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { TopicMeta } from "@/lib/topics";
import { TopicsClient } from "./client";

vi.mock("@/components/features/discover", () => ({
  DiscoverScroller: ({ initialVisibleCount }: { initialVisibleCount: number }) => (
    <div data-testid="scroller">{initialVisibleCount}</div>
  ),
}));

const tv: TopicMeta[] = Array.from({ length: 20 }, (_, index) => ({
  key: `tv-${index}`,
  name: `Drama ${index}`,
  filterParams: { media_type: "tv" },
}));
const movie: TopicMeta = { key: "film", name: "Comedy", filterParams: { media_type: "movie" } };

function renderTopics() {
  render(
    <TopicsClient
      allTopics={[movie, ...tv]}
      genreTopics={tv}
      themeTopics={[movie]}
      topicPreviews={{}}
    />
  );
}

afterEach(cleanup);

describe("topic discovery", () => {
  it("keeps directory links for unfiltered visitors", () => {
    renderTopics();
    expect(screen.getByRole("link", { name: "+3 more" })).toHaveAttribute("href", "/topics/all");
    expect(screen.getByRole("link", { name: "View all 21 topics" })).toHaveAttribute(
      "href",
      "/topics/all"
    );
  });

  it("expands trimmed search matches without loading extra scrollers", () => {
    renderTopics();
    const input = screen.getByRole("textbox", { name: "Search topics" });
    fireEvent.change(input, { target: { value: "  DRAMA  " } });
    expect(screen.queryByRole("link", { name: /View all/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+2 more" }));
    expect(screen.getByRole("link", { name: "Drama 19" })).toHaveAttribute("href", "/topics/tv-19");
    expect(screen.queryByRole("link", { name: "Comedy" })).not.toBeInTheDocument();
    const rows = screen.getAllByTestId("scroller");
    expect(rows).toHaveLength(8);
    expect(rows[0]).toHaveTextContent("10");
    fireEvent.change(input, { target: { value: "dra" } });
    expect(screen.queryByRole("link", { name: "Drama 19" })).not.toBeInTheDocument();
  });

  it("resets the expanded links on tab changes", () => {
    renderTopics();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "TV" }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "+2 more" }));
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Genres" }), { button: 0 });
    expect(screen.getByRole("button", { name: "+2 more" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });
});
