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
  // happy-dom has no Web Animations API; a finished, inert stand-in.
  if (typeof Element.prototype.animate !== "function") {
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: () => ({ onfinish: null, cancel() {}, finished: Promise.resolve() }),
    });
  }
});

afterEach(() => {
  cleanup();
  historyDismiss.mockClear();
  vi.useRealTimers();
});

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
});
