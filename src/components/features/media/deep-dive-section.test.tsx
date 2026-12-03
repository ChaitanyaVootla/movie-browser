/**
 * Deep dive keeps its spoiler gating through the redesign: collapsed it shows
 * only spoiler-free facts, a spoiler's text is not in the DOM until "Reveal",
 * and a viewer who has watched the title sees everything.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { DeepDiveSection } from "./deep-dive-section";

const ITEMS = [
  { subcategory: "trivia", text: "Free fact one.", spoilerLevel: "FREE" },
  { subcategory: "insight", text: "Free fact two.", spoilerLevel: "none" },
  { subcategory: "memorable", text: "The twist is revealed.", spoilerLevel: "HEAVY" },
];

afterEach(cleanup);

describe("DeepDiveSection", () => {
  it("renders the spoiler-free facts in the server HTML and never a spoiler", () => {
    const html = renderToString(<DeepDiveSection items={ITEMS} />);
    expect(html).toContain("Free fact one.");
    expect(html).toContain("Free fact two.");
    expect(html).not.toContain("The twist is revealed.");
    expect(html).toContain("Show 1 more, 1 with spoilers");
  });

  it("shows a spoiler's kind and level but its text only after Reveal", () => {
    render(<DeepDiveSection items={ITEMS} />);
    fireEvent.click(screen.getByRole("button", { name: /Show 1 more/ }));
    expect(screen.getByText("major spoiler", { exact: false })).toBeTruthy();
    expect(screen.queryByText("The twist is revealed.", { exact: false })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Reveal/ }));
    expect(screen.getByText("The twist is revealed.", { exact: false })).toBeTruthy();
  });

  it("opens everything for a viewer who watched it", () => {
    render(<DeepDiveSection items={ITEMS} isWatched />);
    expect(screen.getByText("The twist is revealed.", { exact: false })).toBeTruthy();
  });

  it("says so in one line when every fact is a spoiler", () => {
    render(<DeepDiveSection items={[ITEMS[2]]} />);
    expect(screen.getByText(/1 fact gives away the story/)).toBeTruthy();
    expect(screen.queryByText("The twist is revealed.", { exact: false })).toBeNull();
  });
});
