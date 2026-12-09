/**
 * /spotlight renders every registry page as the home page's rich panel, with the
 * year pages' lens chips under their panel and the two directories after them.
 * Static: no database and no TMDB, so it renders here with nothing mocked but
 * next/font and the pending spinner.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/features/features/spotlight-fonts", () => ({
  condensedFace: { variable: "font-condensed" },
  duneFace: { variable: "font-dune" },
  loreFace: { variable: "font-lore" },
  loreTitleFace: { variable: "font-lore-title" },
  scienceFace: { variable: "font-science" },
}));
vi.mock("@/components/features/layout/nav-pending", () => ({
  InlinePendingSpinner: () => null,
}));

import { FEATURES, groupFeatures } from "@/lib/features/registry";
import SpotlightPage from "./page";

function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

const html = renderToStaticMarkup(<SpotlightPage />);

describe("/spotlight", () => {
  it("shows every registry page as a panel, in group order", () => {
    expect(count(html, "data-spotlight-panel=")).toBe(FEATURES.length);
    const { timely, evergreen } = groupFeatures();
    const order = [...timely, ...evergreen].map((feature) =>
      html.indexOf(`data-spotlight-panel="${feature.id}"`)
    );
    expect(order.every((at) => at > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("puts each year's lens chips right after its panel, and none after a universe", () => {
    for (const feature of FEATURES) {
      const at = html.indexOf(`data-spotlight-panel="${feature.id}"`);
      // The panel is one link with no link inside, so its first </a> closes it.
      const panelEnd = html.indexOf("</a>", at);
      const next = html.indexOf("data-spotlight-panel=", at + 1);
      const between = html.slice(panelEnd, next === -1 ? html.indexOf("By country") : next);
      expect(count(between, "data-lens-chip"), feature.id).toBe(feature.subpages.length);
      for (const subpage of feature.subpages) {
        expect(between, feature.id).toContain(`href="${subpage.href}"`);
      }
    }
  });

  it("spans the last panel of an odd group across both columns", () => {
    const { timely, evergreen } = groupFeatures();
    const spans = [timely, evergreen].filter((group) => group.length % 2 === 1).length;
    expect(count(html, "md:col-span-2")).toBe(spans);
  });

  it("keeps both directories, and no AI one-liner anywhere", () => {
    expect(html).toContain("By country, ");
    expect(html).toContain("By language, ");
    expect(html).not.toContain("data-hook");
  });
});
