/**
 * The home hero carousel takes two kinds of slide: TMDB titles and feature
 * pages (src/lib/features/registry.ts). These tests pin the rules that keep a
 * feature slide safe for the LCP: it never takes slide 0, and with no feature
 * slides the carousel is exactly the title carousel it was.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureCardData } from "@/lib/features/registry";
import type { MediaItem } from "@/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, prefetch: vi.fn() }) }));
// The title slide's children pull in stores, analytics and watch options: out of scope here.
vi.mock("@/components/features/media/media-backdrop", () => ({
  MediaBackdrop: ({ item }: { item: { id: number } }) => (
    <div data-testid="title-backdrop" data-id={item.id} />
  ),
}));
vi.mock("@/components/features/media/hero-content", () => ({
  HeroContent: ({ title }: { title: string }) => <div data-testid="title-content">{title}</div>,
  heroContainerVariants: {},
  heroItemVariants: {},
}));
vi.mock("@/components/features/layout/nav-pending", () => ({
  InlinePendingSpinner: () => null,
  CardPendingOverlay: () => null,
}));

import { HeroCarousel } from "./hero-carousel";
import { __resetPageLoadForTests } from "@/hooks/use-after-page-load";

const movie = (id: number, title: string) =>
  ({ id, media_type: "movie", title, backdrop_path: `/b${id}.jpg` }) as unknown as MediaItem;

const ITEMS = [movie(1, "First"), movie(2, "Second"), movie(3, "Third")];

const YEAR: FeatureCardData = {
  id: "year:2026",
  href: "/year/2026",
  title: "2026 in film and TV",
  blurb: "The year by box office",
  kind: "Year in review",
  cta: "See the year in review",
  backdropPath: "/art.jpg",
  artFrom: "Some Film",
};

afterEach(() => {
  cleanup();
  push.mockClear();
});

describe("HeroCarousel slides", () => {
  it("renders only title slides when no feature slides are passed", () => {
    render(<HeroCarousel items={ITEMS} />);
    expect(screen.getAllByRole("button", { name: /Go to slide/ })).toHaveLength(3);
    expect(screen.queryByText(YEAR.title)).toBeNull();
    expect(screen.getByRole("link", { name: "View First" })).toBeTruthy();
  });

  it("puts a feature slide second, so slide 0 stays the first title", () => {
    render(<HeroCarousel items={ITEMS} featureSlides={[YEAR]} />);
    expect(screen.getAllByRole("button", { name: /Go to slide/ })).toHaveLength(4);
    // Slide 0 is still the first title and is what the hero links to at load.
    expect(screen.getByRole("link", { name: "View First" })).toBeTruthy();
    const backdrops = screen.getAllByTestId("title-backdrop");
    expect(backdrops[0].getAttribute("data-id")).toBe("1");
  });

  it("links the hero and its button to the feature page while that slide shows", () => {
    render(<HeroCarousel items={ITEMS} featureSlides={[YEAR]} />);
    const cta = screen.getByRole("link", { name: /See the year in review/, hidden: true });
    expect(cta.getAttribute("href")).toBe("/year/2026");
    // Hidden slides keep their link out of the tab order.
    expect(cta.getAttribute("tabindex")).toBe("-1");
    expect(cta.closest("[inert]")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
    expect(cta.getAttribute("tabindex")).toBeNull();
    expect(cta.closest("[inert]")).toBeNull();
    expect(screen.getByText("First").closest("[inert]")).toBeTruthy();
    const hero = screen.getByRole("link", { name: `View ${YEAR.title}` });
    fireEvent.keyDown(hero, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/year/2026");
  });

  it("uses the exact TMDB path for the feature backdrop, as an <img>", () => {
    const { container } = render(<HeroCarousel items={ITEMS} featureSlides={[YEAR]} />);
    const images = [...container.querySelectorAll("img")].filter((img) =>
      (img.getAttribute("src") ?? "").endsWith("/art.jpg")
    );
    expect(images.length).toBeGreaterThan(0);
    expect(images[0].getAttribute("src")).toBe("https://image.tmdb.org/t/p/w1280/art.jpg");
    expect(images[0].getAttribute("alt")).toBe("Still from Some Film");
  });

  it("renders nothing without titles, even with a feature slide", () => {
    const { container } = render(<HeroCarousel items={[]} featureSlides={[YEAR]} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("HeroCarousel loading order", () => {
  // The LCP image (slide 0's backdrop) must not share the connection with the
  // other slides' art: they mount only after the page's load event.
  const MANY = [1, 2, 3, 4, 5, 6].map((id) => movie(id, `Title ${id}`));

  function setReadyState(state: DocumentReadyState) {
    Object.defineProperty(document, "readyState", { configurable: true, get: () => state });
  }

  beforeEach(() => {
    // The page-load signal is module state shared by every caller: start over.
    __resetPageLoadForTests(false);
  });

  afterEach(() => {
    setReadyState("complete");
    __resetPageLoadForTests(false);
    vi.useRealTimers();
  });

  it("server HTML holds slide 0's backdrop only", async () => {
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(<HeroCarousel items={MANY} />);
    expect(html.match(/data-testid="title-backdrop"/g)).toHaveLength(1);
    expect(html).toContain('data-id="1"');
  });

  it("mounts the neighbouring slides once the page has loaded", () => {
    setReadyState("loading");
    render(<HeroCarousel items={MANY} />);
    expect(screen.getAllByTestId("title-backdrop").map((el) => el.dataset.id)).toEqual(["1"]);

    setReadyState("complete");
    fireEvent(window, new Event("load"));
    // slide 0, its next neighbour and its previous one (wrapping to the last)
    expect(screen.getAllByTestId("title-backdrop").map((el) => el.dataset.id)).toEqual([
      "1",
      "2",
      "6",
    ]);
  });

  it("mounts them after a cap even if the load event never comes", () => {
    vi.useFakeTimers();
    setReadyState("loading");
    render(<HeroCarousel items={MANY} />);
    expect(screen.getAllByTestId("title-backdrop")).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getAllByTestId("title-backdrop")).toHaveLength(3);
  });

  it("does not auto-advance before the neighbours are mounted", () => {
    vi.useFakeTimers();
    setReadyState("loading");
    render(<HeroCarousel items={MANY} />);
    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    // still slide 0: the first advance waits for the neighbours (cap at 15s)
    expect(screen.getByRole("link", { name: "View Title 1" })).toBeTruthy();
  });

  it("keeps the focused slide still after mouse leave until focus leaves", () => {
    vi.useFakeTimers();
    setReadyState("complete");
    render(<HeroCarousel items={ITEMS} />);
    const hero = screen.getByRole("link", { name: "View First" });
    act(() => hero.focus());
    fireEvent.mouseLeave(hero);
    act(() => { vi.advanceTimersByTime(12_000); });
    expect(hero.getAttribute("aria-label")).toBe("View First");
    act(() => hero.blur());
    act(() => { vi.advanceTimersByTime(12_000); });
    expect(hero.getAttribute("aria-label")).toBe("View Second");
  });

  it("a click on a dot mounts the target slide at once", () => {
    setReadyState("loading");
    render(<HeroCarousel items={MANY} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 4" }));
    expect(screen.getAllByTestId("title-backdrop").map((el) => el.dataset.id)).toContain("4");
  });
});
