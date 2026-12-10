/**
 * The gallery viewer is a hand-rolled full-screen overlay, so it carries the
 * modal-dialog duties the old lightbox's tests pinned (image-gallery.test.tsx):
 * labelled dialog, focus moved in, mobile Back registered (useHistoryDismiss,
 * pwa-mobile.md), Escape closes. Plus its own: the save panel takes Escape
 * first, and moving to another image reports it.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAction: vi.fn() }) }));
const historyDismiss = vi.fn();
vi.mock("@/hooks/use-history-dismiss", () => ({
  useHistoryDismiss: (open: boolean, onClose: () => void) => historyDismiss(open, onClose),
}));

import { GalleryViewer } from "./viewer";
import type { GallerySet, Shot } from "./types";

beforeAll(() => {
  // The save panel asks TMDB for the file size; never let a test reach the network.
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  // happy-dom has no Web Animations API: an inert stand-in that records play state.
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: function (this: Element) {
      const a = {
        target: this,
        playState: "running",
        onfinish: null,
        pause: () => void (a.playState = "paused"),
        play: () => void (a.playState = "running"),
        finish: () => void (a.playState = "finished"),
        cancel: () => void (a.playState = "idle"),
        finished: Promise.resolve(),
      };
      animations.push(a);
      return a;
    },
  });
});

const animations: { target: Element; playState: string }[] = [];

afterEach(() => {
  cleanup();
  historyDismiss.mockClear();
  vi.useRealTimers();
  animations.length = 0;
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
});

const original = (n: number) =>
  Array.from(document.querySelectorAll<HTMLImageElement>("img")).find((i) => i.src.includes(`/original/s${n}.jpg`));

const shot = (i: number): Shot => ({ path: `/s${i}.jpg`, width: 3840, height: 2160, ratio: 16 / 9, lang: null, kind: "still" });
const SET: GallerySet = {
  id: 1,
  mediaType: "movie",
  title: "Dune: Part Two",
  year: "2024",
  stills: [shot(1), shot(2), shot(3)],
  posters: [],
  logos: [],
};

function open(onClose = vi.fn(), onNavigate = vi.fn()) {
  render(<GalleryViewer set={SET} request={{ kind: "still", index: 0, from: null }} onClose={onClose} onNavigate={onNavigate} />);
  return { onClose, onNavigate };
}

describe("GalleryViewer", () => {
  it("is a labelled modal dialog with focus on Close", () => {
    open();
    const dialog = screen.getByRole("dialog", { name: /Dune: Part Two/ });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it("registers with useHistoryDismiss so mobile Back closes it", () => {
    open();
    expect(historyDismiss).toHaveBeenCalledWith(true, expect.any(Function));
  });

  it("closes on Escape", () => {
    vi.useFakeTimers();
    const { onClose } = open();
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => vi.advanceTimersByTime(400));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("reports each move to another image", () => {
    const { onNavigate } = open();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onNavigate).toHaveBeenCalledWith({ kind: "still", index: 1, dir: 1 });
  });

  it("gives Escape to the open save panel before the viewer", () => {
    vi.useFakeTimers();
    const { onClose } = open();
    fireEvent.click(screen.getByRole("button", { name: "Save options" }));
    expect(screen.getByRole("dialog", { name: "Save image" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => vi.advanceTimersByTime(400));
    expect(screen.queryByRole("dialog", { name: "Save image" })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("moves the same on-screen node out (no remount, no reload, no jump back)", () => {
    open();
    const shown = original(1);
    expect(shown).toBeDefined();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    // The leaving image is the very element that was on screen, not a fresh copy.
    expect(original(1)).toBe(shown);
    expect(original(2)).toBeDefined();
  });

  it("starts the move only once the incoming image is decoded", async () => {
    const pending: (() => void)[] = [];
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      value: () => new Promise<void>((r) => pending.push(r)),
    });
    open();
    animations.length = 0;
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(animations).toHaveLength(2);
    expect(animations.every((a) => a.playState === "paused")).toBe(true);
    await act(async () => pending.forEach((r) => r()));
    expect(animations.every((a) => a.playState === "running")).toBe(true);
  });

  it("lands a running move before starting the next", () => {
    Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: () => new Promise(() => {}) });
    open();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const first = animations.slice(-2);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(first.every((a) => a.playState === "finished")).toBe(true);
  });

  it("keeps the old ambilight under the new one until the new one has faded in", () => {
    open();
    const ambient = () => Array.from(document.querySelectorAll<HTMLImageElement>("img")).filter((i) => i.className.includes("blur-3xl"));
    expect(ambient()).toHaveLength(1);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const both = ambient();
    expect(both.map((i) => i.src.split("/").pop())).toEqual(["s1.jpg", "s2.jpg"]);
    fireEvent.animationEnd(both[1]);
    expect(ambient().map((i) => i.src.split("/").pop())).toEqual(["s2.jpg"]);
  });
});
