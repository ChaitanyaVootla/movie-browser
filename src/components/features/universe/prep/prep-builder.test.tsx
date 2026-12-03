/**
 * The Doomsday timeline marks what the viewer has seen only after the user store
 * hydrates: the server HTML and the first client render carry no viewer state.
 */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { useUserStore } from "@/stores/user";
import { PrepBuilder, type BuilderHero, type BuilderTitle } from "./prep-builder";

function title(key: string, id: number, year: number, isMovie = true): BuilderTitle {
  return {
    key,
    title: `Title ${key}`,
    year,
    date: `${year}-05-01`,
    href: `/${isMovie ? "movie" : "series"}/${id}/t-${key}`,
    posterUrl: null,
    isMovie,
    runtime: isMovie ? 120 : null,
    continuity: "mcu",
  };
}

const TITLES: Record<string, BuilderTitle> = {
  one: title("one", 10, 2011),
  two: title("two", 11, 2013),
  show: title("show", 20, 2021, false),
};

const HEROES: BuilderHero[] = [
  {
    id: 1,
    role: "Thor",
    actor: "Chris Hemsworth",
    portraitUrl: null,
    versions: [{ personId: 1, actor: "Chris Hemsworth", arrives: true, titleKeys: ["one", "two", "show"] }],
    otherRoles: [],
    marks: [],
  },
];

function Builder() {
  return (
    <PrepBuilder
      heroes={HEROES}
      titles={TITLES}
      continuities={[{ key: "mcu", label: "Marvel Studios", short: "Marvel Studios", color: "var(--viz-1)" }]}
      defaultIds={[1]}
      path="/universe/test"
      label="Test"
      wordmark="Test"
      rootLabel="Test, December 18, 2026"
      targetDate="2026-12-18"
    />
  );
}

afterEach(() => {
  cleanup();
  useUserStore.getState().reset();
});

describe("prep timeline viewer state", () => {
  it("draws no viewer state on the server", () => {
    const html = renderToStaticMarkup(<Builder />);
    expect(html).not.toContain('data-seen="seen"');
    expect(html).not.toContain('data-seen="started"');
    expect(html).not.toContain("data-viewer-key");
  });

  it("greys the seen stops and rings the started series once hydrated", () => {
    const { container } = render(<Builder />);
    expect(container.querySelectorAll('[data-seen="seen"]')).toHaveLength(0);
    act(() => {
      useUserStore.setState({
        isHydrated: true,
        watchedMovies: new Set([10]),
        seriesProgress: new Map([[20, { watched: 2, total: 8, pct: 25, status: "WATCHING" }]]),
      });
    });
    expect(container.querySelectorAll('[data-seen="seen"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-seen="started"]')).toHaveLength(1);
    expect(container.querySelector('[data-viewer-key="seen"]')).not.toBeNull();
    expect(container.querySelector('[data-viewer-key="watching"]')).not.toBeNull();
    // The character says how much of it is seen.
    expect(container.querySelector('[data-toggle="1"]')?.getAttribute("aria-label")).toContain(
      "3 titles, 1 seen"
    );
    // What is left: one film (2h) and one series.
    expect(container.querySelector("[data-viewer-left]")?.textContent).toBe("2h");
  });

  it("opens a stop's card on focus and closes it on Escape, without selecting anything", () => {
    const { container } = render(<Builder />);
    const toggle = container.querySelector('[data-toggle="1"]');
    const before = toggle?.getAttribute("aria-pressed");
    const stop = container.querySelector<SVGAElement>("[data-stop]");
    expect(stop).not.toBeNull();
    if (!stop) return;
    act(() => stop.focus());
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Title one");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("#1 on your list");
    fireEvent.keyDown(stop, { key: "Escape" });
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
    expect(toggle?.getAttribute("aria-pressed")).toBe(before);
  });

  it("walks a character's stops with the arrow keys", () => {
    const { container } = render(<Builder />);
    const toggle = container.querySelector<SVGGElement>('[data-toggle="1"]');
    if (!toggle) throw new Error("no toggle");
    act(() => toggle.focus());
    fireEvent.keyDown(toggle, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("aria-label")).toContain("Title one");
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("aria-label")).toContain("Title two");
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowLeft" });
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(toggle);
  });
});
