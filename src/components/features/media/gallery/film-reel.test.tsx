/**
 * The title-page gallery strip: tabs only for kinds the title has, the edge
 * print (quality + pixel size) under every frame, a Save button per frame, and
 * the viewer opened with the right kind and index.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const trackAction = vi.fn();
vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAction }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));

import { FilmReel } from "./film-reel";
import type { GallerySet, Shot } from "./types";

afterEach(() => {
  cleanup();
  trackAction.mockClear();
});

const shot = (kind: Shot["kind"], i: number, width: number, height: number, lang: string | null = null): Shot => ({
  path: `/${kind}${i}.jpg`,
  width,
  height,
  ratio: width / height,
  lang,
  kind,
});

const SET: GallerySet = {
  id: 693134,
  mediaType: "movie",
  title: "Dune: Part Two",
  year: "2024",
  stills: [shot("still", 1, 3840, 2160), shot("still", 2, 1920, 1080, "en")],
  posters: [shot("poster", 1, 2000, 3000)],
  logos: [],
};

describe("FilmReel", () => {
  it("offers a tab per kind the title has, with counts", () => {
    render(<FilmReel set={SET} onOpen={vi.fn()} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Stills2", "Posters1"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0].getAttribute("aria-controls")).toBe(screen.getByRole("tabpanel").id);
  });

  it("prints each frame's quality and size, and only the exceptional text state", () => {
    render(<FilmReel set={SET} onOpen={vi.fn()} />);
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("4K")).toBeInTheDocument();
    expect(within(panel).getByText("3840×2160")).toBeInTheDocument();
    expect(within(panel).getByText("Full HD")).toBeInTheDocument();
    // Stills are usually textless, so only the one with a title is marked.
    expect(within(panel).queryByText("Textless")).toBeNull();
    expect(within(panel).getAllByText("With title")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Save still/ })).toHaveLength(2);
  });

  it("switches to posters and records the tab", () => {
    render(<FilmReel set={SET} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Posters/ }));
    expect(screen.getByRole("button", { name: "Save poster 1" })).toBeInTheDocument();
    // Posters usually carry text, so a textless one is the one worth marking.
    expect(within(screen.getByRole("tabpanel")).getByText("Textless")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save still/ })).toBeNull();
    expect(trackAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: "gallery_tab", itemId: 693134, metadata: { kind: "poster" } })
    );
  });

  it("opens the viewer at the clicked frame, from that frame", () => {
    const onOpen = vi.fn();
    render(<FilmReel set={SET} onOpen={onOpen} />);
    const frame = screen.getByRole("button", { name: /^Open still 2,/ });
    fireEvent.click(frame);
    expect(onOpen).toHaveBeenCalledWith({ kind: "still", index: 1, from: frame });
    fireEvent.click(screen.getByRole("button", { name: "View all" }));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: "still", index: 0, from: null });
  });

  it("loads every frame lazily from one light file, the viewer's preview size", () => {
    render(<FilmReel set={SET} onOpen={vi.fn()} />);
    const img = screen.getByRole("img", { name: "Dune: Part Two, still 1" });
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img.getAttribute("src")).toContain("/w780/still1.jpg");
    expect(img).not.toHaveAttribute("srcset");
    fireEvent.click(screen.getByRole("tab", { name: /Posters/ }));
    expect(screen.getByRole("img", { name: "Dune: Part Two, poster 1" }).getAttribute("src")).toContain("/w342/poster1.jpg");
  });

  it("eases the focus zoom: the transition names `scale`, the property Tailwind v4's scale-* sets", () => {
    // Listing `transform` instead made the zoom jump in one frame while only the brightness eased.
    render(<FilmReel set={SET} onOpen={vi.fn()} />);
    const cls = screen.getByRole("img", { name: "Dune: Part Two, still 1" }).className;
    expect(cls).toContain("group-hover/frame:scale-[1.045]");
    expect(cls).toContain("transition-[scale,filter]");
    expect(cls).not.toMatch(/transition-\[transform/);
    // Kept on its own layer, so no re-raster snap where the transition starts and ends.
    expect(cls).toContain("[will-change:scale,filter]");
  });
});
