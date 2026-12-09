/**
 * The home Spotlight section. Two panels are on the home page on any given day,
 * but all four templates must render from the snapshot alone (no fetch, no
 * await), so each one is rendered to static HTML here.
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

import { FEATURE_PREVIEWS } from "@/lib/features/links.generated";
import { FEATURES, listSpotlight, type FeaturePage } from "@/lib/features/registry";
import { SPOTLIGHT_ART } from "@/lib/features/spotlight-art.generated";
import { artPath } from "./spotlight-art";
import { PANEL_MAX_CARDS, SpotlightPanel, SpotlightSection } from "./spotlight-preview";
import {
  CINZEL_DECORATIVE_400,
  CONDENSED_900,
  GRUPPO_400,
  layoutWord,
  textWidthEm,
} from "./spotlight-type";

function feature(id: string): FeaturePage {
  const found = FEATURES.find((entry) => entry.id === id);
  if (!found) throw new Error(`no feature ${id}`);
  return found;
}

function panelHtml(id: string): string {
  return renderToStaticMarkup(<SpotlightPanel feature={feature(id)} />);
}

function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

/** The cards a panel renders: the snapshot's items, up to what a panel can show. */
function items(id: string) {
  return (FEATURE_PREVIEWS[id]?.items ?? []).slice(0, PANEL_MAX_CARDS);
}

describe("SpotlightSection", () => {
  const today = listSpotlight(new Date("2026-12-02T10:00:00Z"));
  const html = renderToStaticMarkup(<SpotlightSection features={today} />);

  it("renders one section with two panels and one link to the index", () => {
    expect(count(html, 'data-testid="home-spotlight"')).toBe(1);
    expect(count(html, "data-spotlight-panel=")).toBe(2);
    expect(html).toContain('data-spotlight-panel="year:2026"');
    expect(html).toContain('data-spotlight-panel="universe:avengers-doomsday"');
    expect(count(html, 'href="/spotlight"')).toBe(1);
    expect(html).toContain("More in Spotlight");
  });

  it("never renders more than two panels, and nothing at all for an empty list", () => {
    const all = renderToStaticMarkup(<SpotlightSection features={[...FEATURES]} />);
    expect(count(all, "data-spotlight-panel=")).toBe(2);
    expect(renderToStaticMarkup(<SpotlightSection features={[]} />)).toBe("");
  });

  it("makes each panel a single link with a heading inside and no nested link", () => {
    for (const entry of FEATURES) {
      const panel = panelHtml(entry.id);
      expect(panel.startsWith("<a "), entry.id).toBe(true);
      expect(panel.endsWith("</a>"), entry.id).toBe(true);
      expect(count(panel, "<a "), entry.id).toBe(1);
      expect(panel, entry.id).toContain(`href="${entry.href}"`);
      expect(count(panel, "<h3"), entry.id).toBe(1);
      expect(panel, entry.id).not.toContain("<canvas");
    }
  });

  it("shows no kind label: the kind is in the heading, for screen readers only", () => {
    for (const entry of FEATURES) {
      const panel = panelHtml(entry.id);
      expect(panel, entry.id).toContain(`<span class="sr-only">${entry.kind}: `);
      expect(count(panel, entry.kind), entry.id).toBe(1);
      // The old overline was an all-caps label.
      expect(panel, entry.id).not.toContain("tracking-wider");
    }
  });

  it("shows every figure of the snapshot, exactly as written there", () => {
    for (const entry of FEATURES) {
      const panel = panelHtml(entry.id);
      for (const figure of FEATURE_PREVIEWS[entry.id]?.figures ?? []) {
        // One line: the number, then its label.
        expect(panel, entry.id).toContain(`>${figure.value}</span> ${figure.label}</span>`);
      }
    }
  });
});

describe("panels", () => {
  it("shows the page's top items as one row of wide cards, none of them a link", () => {
    for (const entry of FEATURES) {
      const panel = panelHtml(entry.id);
      const list = items(entry.id);
      expect(list.length, entry.id).toBeGreaterThanOrEqual(4);
      expect(count(panel, 'data-spotlight-items="panel"'), entry.id).toBe(1);
      expect(count(panel, "data-card="), entry.id).toBe(list.length);
      for (const item of list) {
        if (item.type === "person") {
          // The portrait, with the two lines beside it.
          expect(panel, entry.id).toContain(`https://image.tmdb.org/t/p/w185${item.image}`);
        } else {
          // The backdrop when the snapshot has one, with the title's name on it.
          expect(panel, entry.id).toContain(
            `https://image.tmdb.org/t/p/w300${item.wide ?? item.image}`
          );
        }
      }
    }
    const year = panelHtml("year:2026");
    expect(count(year, 'data-card="title"')).toBeGreaterThan(0);
    expect(count(year, 'data-card="person"')).toBeGreaterThan(0);
  });

  it("year: the numerals over ONE lazy pre-composed wall image, then the cards", () => {
    const html = panelHtml("year:2026");
    // The plate and its outline twin: the same word at the same glyph positions,
    // in viewBoxes exactly as wide as the word. The SVGs are 100% wide in CSS, so
    // the word spans the panel.
    const word = layoutWord("2026", CONDENSED_900, -0.02);
    expect(count(html, `viewBox="0 0 ${word.width} 920"`)).toBe(2);
    expect(count(html, `<text x="${word.xs.join(" ")}"`)).toBe(2);
    expect(count(html, ">2026</text>")).toBe(2);
    expect(html).toContain("The year in film and TV");
    // One composed wall in the numerals (same origin, 1x and 2x), then one image per card.
    const images = 1 + items("year:2026").length;
    expect(count(html, "<img")).toBe(images);
    expect(count(html, 'loading="lazy"')).toBe(images);
    const art = SPOTLIGHT_ART["year:2026"];
    expect(art).toBeDefined();
    expect(html).toContain(`src="${artPath("year:2026", art?.key ?? "", 1)}"`);
    expect(html).toContain(`${artPath("year:2026", art?.key ?? "", 2)} 2x`);
    // No TMDB image inside the art (the cards may show the same titles).
    const heading = html.slice(html.indexOf("<h3"), html.indexOf("</h3>"));
    expect(heading).not.toContain("image.tmdb.org");
    expect(count(heading, "<img")).toBe(1);
    expect(html).toContain("Open the 2026 review");
  });

  it("prep: the wordmark over the cast's faces, the release date and the action", () => {
    const html = panelHtml("universe:avengers-doomsday");
    const word = layoutWord("DOOMSDAY", CONDENSED_900, -0.01);
    expect(count(html, `viewBox="0 0 ${word.width} 890"`)).toBe(2);
    expect(count(html, ">DOOMSDAY</text>")).toBe(2);
    expect(html).toContain("Catch up, one hero at a time");
    expect(count(html, "<img")).toBe(1 + items("universe:avengers-doomsday").length);
    expect(html).toContain('src="/images/spotlight/universe-avengers-doomsday.');
    // The countdown's server render is the date sentence: no number that goes stale.
    expect(html).toContain("Avengers: Doomsday opens December 18, 2026");
    expect(html).toContain("Build your catch-up list");
  });

  it("guide: the drawn two-layer sky with the wordmark between the layers, images only in the cards", () => {
    const html = panelHtml("universe:dune");
    expect(count(html, "<img")).toBe(items("universe:dune").length);
    const word = layoutWord("DUNE", GRUPPO_400, 0.2);
    expect(html).toContain(`viewBox="0 0 ${word.width} 544"`);
    const skies = [...html.matchAll(/<svg[^>]*viewBox="0 0 1440 720"/g)].map(
      (match) => match.index ?? 0
    );
    expect(skies).toHaveLength(2);
    const at = html.indexOf(">DUNE</text>");
    expect(at).toBeGreaterThan(skies[0] ?? 0);
    expect(at).toBeLessThan(skies[1] ?? 0);
    expect(html).toContain("5h 22m");
    expect(html).toContain("See the watch order");
  });

  it("lore: one line with a CSS band for the O, sized from its measured width, images only in the cards", () => {
    const html = panelHtml("universe:middle-earth");
    expect(count(html, "<img")).toBe(items("universe:middle-earth").length);
    // The O of "ONE" is the band, so the letters read "THE " + "NE RING".
    expect(html).toMatch(/>THE <span[^>]*><span[^>]*><\/span><\/span>NE RING<\/span>/);
    const lockupEm = textWidthEm("THE NE RING", CINZEL_DECORATIVE_400, 0.1) + 0.76 + 0.05 + 0.1;
    expect(html).toContain(`--lockup-em:${lockupEm.toFixed(3)}`);
    expect(html).toContain("About 4,860 years. Seven bearers. One way to end it.");
    expect(html).toContain("Follow the Ring");
  });
});

describe("art sizing", () => {
  it("gives every panel one art box, shaped like its own art, for the shared height", () => {
    // The CSS sets width = min(100%, art height x --ratio), so each art block is
    // the same height and only as wide as its shape.
    const shapes: Record<string, string> = {
      "year:2026": (1994 / 920).toFixed(4),
      "universe:avengers-doomsday": (4339 / 890).toFixed(4),
      "universe:dune": "2.3000",
    };
    for (const [id, ratio] of Object.entries(shapes)) {
      const html = panelHtml(id);
      expect(count(html, "--ratio:"), id).toBe(1);
      expect(html, id).toContain(`--ratio:${ratio}`);
    }
    expect(count(panelHtml("universe:middle-earth"), "--ratio:")).toBe(1);
  });
});

describe("word layout", () => {
  it("places one x per glyph and makes the box exactly as wide as the word", () => {
    // 2 0 2 6 = 0.505 + 0.526 + 0.505 + 0.5175 em, with three gaps of -0.02em.
    const word = layoutWord("2026", CONDENSED_900, -0.02);
    expect(word.chars).toEqual(["2", "0", "2", "6"]);
    expect(word.xs).toEqual([0, 485, 991, 1476]);
    expect(word.width).toBe(1994);
  });

  it("gives every year its own width (a 1 is narrow) and never returns a zero box", () => {
    expect(layoutWord("2011", CONDENSED_900, -0.02).width).toBeLessThan(
      layoutWord("2026", CONDENSED_900, -0.02).width
    );
    expect(layoutWord("", CONDENSED_900).width).toBe(1);
    // A glyph outside the table still takes room.
    expect(layoutWord("É", CONDENSED_900).width).toBe(510);
  });
});
