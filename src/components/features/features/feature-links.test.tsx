/**
 * The Spotlight banner on movie, series and person pages: the way back to the
 * feature pages that refer to a title or person. It renders from the generated
 * snapshot alone, so it is rendered to static HTML here.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font is a compiler transform; outside Next it has no runtime.
vi.mock("./spotlight-fonts", () => ({
  condensedFace: { variable: "font-condensed" },
  duneFace: { variable: "font-dune" },
  loreFace: { variable: "font-lore" },
  loreTitleFace: { variable: "font-lore-title" },
  scienceFace: { variable: "font-science" },
}));
vi.mock("@/components/features/layout/nav-pending", () => ({
  InlinePendingSpinner: () => null,
}));

import { featureActionLabel, getBacklinksFor, pickBacklinks } from "@/lib/features/links";
import { FEATURE_PREVIEWS } from "@/lib/features/links.generated";
import { FEATURES, type FeaturePage } from "@/lib/features/registry";
import { FeatureLinks } from "./feature-links";
import { orderItems } from "./spotlight-items";

function html(type: "movie" | "series" | "person", id: number): string {
  return renderToStaticMarkup(<FeatureLinks type={type} id={id} />);
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function feature(id: string): FeaturePage {
  const found = FEATURES.find((entry) => entry.id === id);
  if (!found) throw new Error(`no feature ${id}`);
  return found;
}

describe("FeatureLinks", () => {
  it("renders nothing for a title no feature page refers to", () => {
    expect(html("movie", 27205)).toBe("");
  });

  it("renders one banner for Dune (2021): art, title, blurb and a derived action", () => {
    const out = html("movie", 438631);
    expect(count(out, 'data-testid="feature-links"')).toBe(1);
    expect(count(out, "data-spotlight-banner=")).toBe(1);
    expect(out).toContain('data-spotlight-banner="universe:dune"');
    expect(out).toContain('href="/universe/dune"');
    // The registry's artwork, as a lazy <img>.
    const dune = feature("universe:dune");
    expect(out).toContain(`src="https://image.tmdb.org/t/p/w780${dune.art.backdropPath}"`);
    expect(out).toContain('loading="lazy"');
    expect(out).toContain(`>${dune.title}</span>`);
    expect(out).toContain(dune.blurb);
    expect(out).toContain("Open the Dune guide");
  });

  it("shows the page's top items as poster tiles and marks the one you are on", () => {
    // Dune (2021) is the first film of the Dune guide's watch order.
    const dune = html("movie", 438631);
    const tiles = FEATURE_PREVIEWS["universe:dune"]?.items ?? [];
    expect(count(dune, 'data-spotlight-items="banner"')).toBe(1);
    expect(count(dune, "<li")).toBe(tiles.length);
    expect(count(dune, 'data-current="true"')).toBe(1);
    expect(dune).toContain(">This film</span>");
    // A person keeps their own line: Elijah Wood is Frodo on the Middle-earth page.
    const wood = html("person", 109);
    expect(count(wood, 'data-current="true"')).toBe(1);
    expect(wood).not.toContain("This film");
    expect(wood).toContain(">Frodo Baggins</span>");
    // A series page says "This show" (the first series among the Dune tiles).
    const show = tiles.find((item) => item.type === "series");
    if (!show) throw new Error("the Dune snapshot has no series tile");
    expect(html("series", show.id)).toContain(">This show</span>");
  });

  it("moves the current tile to the front only when a narrow row would hide it", () => {
    const list = FEATURE_PREVIEWS["universe:middle-earth"]?.items ?? [];
    const far = list[8];
    const near = list[1];
    if (!far || !near) throw new Error("the Middle-earth snapshot has fewer tiles than expected");
    expect(orderItems(list, { type: far.type, id: far.id })[0]).toEqual(far);
    expect(orderItems(list, { type: far.type, id: far.id })).toHaveLength(list.length);
    expect(orderItems(list, { type: near.type, id: near.id })).toEqual([...list]);
    expect(orderItems(list)).toEqual([...list]);
  });

  it("makes each banner a single link with no nested link", () => {
    for (const [type, id] of [
      ["movie", 438631],
      ["movie", 693134],
      ["series", 84773],
      ["person", 109],
    ] as const) {
      const out = html(type, id);
      const banners = count(out, "data-spotlight-banner=");
      expect(banners, `${type} ${id}`).toBeGreaterThan(0);
      expect(count(out, "<a "), `${type} ${id}`).toBe(banners);
    }
  });

  it("has a sentence-case heading for the outline and no tracked-caps label", () => {
    const out = html("series", 84773);
    expect(out).toContain('<h2 id="feature-links-heading" class="sr-only">In the spotlight</h2>');
    expect(out).not.toContain("uppercase");
    expect(out).not.toContain("Featured in");
  });

  it("shows two banners for a title in two pages, the universe before the year", () => {
    // Dune: Part Two is in the Dune guide and in the 2024 review.
    const out = html("movie", 693134);
    expect(count(out, "data-spotlight-banner=")).toBe(2);
    expect(out.indexOf('data-spotlight-banner="universe:dune"')).toBeLessThan(
      out.indexOf('data-spotlight-banner="year:2024"')
    );
    expect(out).toContain("Open the 2024 review");
    // Side by side from md.
    expect(out).toContain("md:grid-cols-2");
  });

  it("shows banners on series and person pages too", () => {
    expect(html("series", 84773)).toContain('data-spotlight-banner="universe:middle-earth"');
    expect(html("person", 109)).toContain('data-spotlight-banner="universe:middle-earth"');
  });
});

describe("backlink selection", () => {
  const page = (id: string, extra: Partial<FeaturePage> = {}): FeaturePage => ({
    id,
    source: { type: "universe", slug: id },
    href: `/${id}`,
    title: id,
    blurb: "",
    kind: "Universe",
    updated: "2026-01-01",
    changesDaily: false,
    hero: false,
    spotlightRank: 50,
    art: { backdropPath: null, from: id },
    subpages: [],
    ...extra,
  });
  const year = (id: string, extra: Partial<FeaturePage> = {}) =>
    page(id, { kind: "Year in review", ...extra });

  it("never returns more than two", () => {
    const list = [page("a"), page("b"), page("c"), year("y")];
    expect(pickBacklinks(list, "2026-12-02")).toHaveLength(2);
    expect(getBacklinksFor("movie", 693134).length).toBeLessThanOrEqual(2);
  });

  it("prefers a timely page, then a universe over a year, whatever the input order", () => {
    const timelyYear = year("y-now", { until: "2027-01-31" });
    const oldYear = year("y-old");
    const guide = page("guide");
    for (const list of [
      [oldYear, guide, timelyYear],
      [guide, timelyYear, oldYear],
    ]) {
      expect(pickBacklinks(list, "2026-12-02").map((f) => f.id)).toEqual(["y-now", "guide"]);
    }
    // With nothing timely, the universe leads.
    expect(pickBacklinks([oldYear, guide], "2026-12-02").map((f) => f.id)).toEqual([
      "guide",
      "y-old",
    ]);
  });
});

describe("featureActionLabel", () => {
  it("derives the action from the kind and the template", () => {
    expect(featureActionLabel(feature("year:2026"))).toBe("Open the 2026 review");
    expect(featureActionLabel(feature("year:2024"))).toBe("Open the 2024 review");
    expect(featureActionLabel(feature("universe:dune"))).toBe("Open the Dune guide");
    expect(featureActionLabel(feature("universe:avengers-doomsday"))).toBe(
      "Build your Doomsday catch-up list"
    );
    expect(featureActionLabel(feature("universe:middle-earth"))).toBe("Follow The One Ring");
  });

  it("gives every registry page an action", () => {
    for (const entry of FEATURES) expect(featureActionLabel(entry).length).toBeGreaterThan(5);
  });
});
