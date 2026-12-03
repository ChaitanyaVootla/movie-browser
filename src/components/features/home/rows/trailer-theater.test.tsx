/**
 * The trailer theater's click model: a click or Enter selects, hover never
 * does, arrows only move focus, and a switch while the player has sound
 * replaces the one player instead of adding a second.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/features/media/title-actions/title-actions", () => ({
  TitleActions: () => null,
}));

import { TrailerTheater } from "./trailer-theater";
import { THEATER_QUEUE_LIST } from "@/components/features/media/theater/theater-classes";
import type { HomeTrailer } from "./types";

function trailer(id: number, title: string): HomeTrailer {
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
    youtubeKey: `yt${id}`,
    trailerType: "Trailer",
  };
}

const TRAILERS = [trailer(1, "First Film"), trailer(2, "Second Film"), trailer(3, "Third Film")];

class FakeObserver {
  constructor(private cb: IntersectionObserverCallback) {}
  observe(el: Element) {
    this.cb([{ isIntersecting: false, target: el } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  // happy-dom would otherwise really load the YouTube embed into the iframe.
  const happy = (window as unknown as { happyDOM?: { settings?: { disableIframePageLoading?: boolean } } }).happyDOM;
  if (happy?.settings) happy.settings.disableIframePageLoading = true;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const options = () => screen.getAllByRole("option");
const selectedTitle = () => options().find((o) => o.getAttribute("aria-selected") === "true")?.textContent ?? "";
const detailsHeading = () => screen.getByRole("heading", { level: 3 }).textContent;

function renderTheater() {
  return render(<TrailerTheater trailers={TRAILERS} ssrDay="2026-12-03" />);
}

describe("TrailerTheater selection", () => {
  it("starts on the first trailer with one tab stop", () => {
    renderTheater();
    expect(selectedTitle()).toContain("First Film");
    expect(options().map((o) => o.tabIndex)).toEqual([0, -1, -1]);
  });

  it("hover (mouse or pointer) never changes the selection", () => {
    vi.useFakeTimers();
    try {
      renderTheater();
      const second = options()[1];
      fireEvent.pointerEnter(second, { pointerType: "mouse" });
      fireEvent.mouseEnter(second);
      fireEvent.mouseOver(second);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(selectedTitle()).toContain("First Film");
      expect(detailsHeading()).toContain("First Film");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a click selects and the details follow", () => {
    renderTheater();
    fireEvent.click(options()[2]);
    expect(selectedTitle()).toContain("Third Film");
    expect(options()[2].textContent).toContain("Now showing");
    expect(detailsHeading()).toContain("Third Film");
  });

  it("arrow keys move focus only; Enter (the button's click) selects", () => {
    renderTheater();
    const list = screen.getByRole("listbox");
    act(() => options()[0].focus());
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(document.activeElement).toBe(options()[1]);
    expect(selectedTitle()).toContain("First Film");
    expect(options().map((o) => o.tabIndex)).toEqual([-1, 0, -1]);
    fireEvent.keyDown(list, { key: "End" });
    expect(document.activeElement).toBe(options()[2]);
    // A native button turns Enter / Space into a click.
    fireEvent.click(document.activeElement as HTMLElement);
    expect(selectedTitle()).toContain("Third Film");
  });

  it("switching while the player has sound replaces it: one player, the new video", () => {
    const { container } = renderTheater();
    fireEvent.click(screen.getByRole("button", { name: /play with sound/i }));
    expect(container.querySelectorAll("iframe")).toHaveLength(1);
    expect(container.querySelector("iframe")?.getAttribute("src")).toContain("/embed/yt1?");

    fireEvent.click(options()[1]);
    const frames = container.querySelectorAll("iframe");
    expect(frames).toHaveLength(1);
    expect(frames[0].getAttribute("src")).toContain("/embed/yt2?");
    expect(options()[1].textContent).toContain("Playing with sound");

    fireEvent.click(screen.getByRole("button", { name: /close the player/i }));
    expect(container.querySelectorAll("iframe")).toHaveLength(0);
  });

  it("is laid out by the shared theater (the title page's Videos use the same one)", () => {
    const { container } = renderTheater();
    expect(container.querySelectorAll("[data-theater-stage]")).toHaveLength(1);
    const caption = container.querySelectorAll("[data-theater-caption]");
    expect(caption).toHaveLength(1);
    expect(caption[0].querySelector("h3")?.textContent).toContain("First Film");
    expect(screen.getByRole("listbox").getAttribute("class")).toBe(THEATER_QUEUE_LIST);
    // The stateful action row and the play button exist once (moved by CSS, never duplicated).
    expect(screen.getAllByRole("button", { name: /play with sound/i })).toHaveLength(1);
  });

  it("with sound, the caption leaves the stage (xl) but stays under it on smaller screens", () => {
    const { container } = renderTheater();
    const cls = () => container.querySelector("[data-theater-caption]")?.getAttribute("class") ?? "";
    expect(cls()).not.toMatch(/(^|\s)xl:hidden(\s|$)/);
    fireEvent.click(screen.getByRole("button", { name: /play with sound/i }));
    expect(cls()).toMatch(/(^|\s)xl:hidden(\s|$)/);
  });

  it("no player is mounted while the stage is off screen", () => {
    vi.useFakeTimers();
    try {
      const { container } = renderTheater();
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(container.querySelectorAll("iframe")).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
