/**
 * The action row's chunk loads only near the screen or on intent, inside a box
 * that keeps its height.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/features/media/title-actions/title-actions", () => ({
  TitleActions: () => <span data-testid="title-actions" />,
}));

import { Actions } from "./rich-cards";
import type { HomeFeature } from "./types";

const ITEM: HomeFeature = {
  id: 5,
  mediaType: "movie",
  title: "A Film",
  href: "/movie/5/a-film",
  posterPath: null,
  backdropPath: null,
  date: "2020-01-01",
  rating: 7,
  votes: 10,
  genres: [],
  oneLiner: "",
  runtime: null,
  logoPath: null,
  director: "",
  cast: [],
  streaming: [],
  rentOrBuy: [],
  ratings: [],
};

let fire: ((entries: { isIntersecting: boolean; target: Element }[]) => void) | null = null;
const observed: Element[] = [];

class FakeObserver {
  constructor(cb: (entries: { isIntersecting: boolean; target: Element }[]) => void) {
    fire = cb;
  }
  observe(el: Element) {
    observed.push(el);
  }
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Actions", () => {
  it("keeps a 40px placeholder until the row nears the screen", async () => {
    const { container } = render(<Actions item={ITEM} />);
    expect(screen.queryByTestId("title-actions")).toBeNull();
    expect(container.querySelector(".h-10")).not.toBeNull();
    const target = observed[observed.length - 1];
    act(() => fire?.([{ isIntersecting: true, target }]));
    expect(await screen.findByTestId("title-actions")).toBeInTheDocument();
  });

  it("mounts on pointer intent", async () => {
    const { container } = render(<Actions item={ITEM} />);
    expect(screen.queryByTestId("title-actions")).toBeNull();
    fireEvent.pointerEnter(container.firstElementChild as Element);
    expect(await screen.findByTestId("title-actions")).toBeInTheDocument();
  });
});
