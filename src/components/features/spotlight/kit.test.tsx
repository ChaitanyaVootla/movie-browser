/**
 * The shared pieces of the Spotlight pages, rendered to static HTML: the
 * section intro with its note behind the info icon, the lead card of a ranked
 * list, and the bar. All are server components without hooks.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bar } from "./bar";
import { Intro } from "./intro";
import { LeadTitle, type LeadTitleData } from "./lead-title";

function attr(html: string, name: string): string[] {
  // Case-insensitive: React writes `popoverTarget`, which the HTML parser lowercases.
  return [...html.matchAll(new RegExp(`${name}="([^"]*)"`, "gi"))].map((match) => match[1] ?? "");
}

describe("Intro", () => {
  it("puts the note in the HTML, in a popover the info button opens", () => {
    const html = renderToStaticMarkup(
      <Intro id="best-heading" heading="The best films">
        Ranked by TMDB user score above a vote floor.
      </Intro>
    );
    expect(html).toContain("The best films");
    const [target] = attr(html, "popovertarget");
    expect(target).toBeTruthy();
    // The note element: popover="auto", its id is the button's target, and it holds the text.
    const note = html.match(/<span[^>]*popover="auto"[^>]*>([\s\S]*?)<\/span><\/span>/);
    expect(note).not.toBeNull();
    expect(note?.[0]).toContain(`id="${target}"`);
    expect(note?.[0]).toContain("Ranked by TMDB user score above a vote floor.");
  });

  it("renders no note and no button without an explanation", () => {
    const html = renderToStaticMarkup(<Intro id="more-heading" heading="More of 2026" />);
    expect(html).not.toContain("popover");
    expect(html).not.toContain("<button");
  });

  it("shows the lead line visibly, outside the note", () => {
    const html = renderToStaticMarkup(
      <Intro id="world-heading" heading="Around the world" lead="47 countries, ranked.">
        How a country is counted.
      </Intro>
    );
    const leadAt = html.indexOf("47 countries, ranked.");
    const noteAt = html.indexOf('popover="auto"');
    expect(leadAt).toBeGreaterThan(-1);
    expect(html.slice(leadAt - 200, leadAt)).toContain("<p");
    // The lead comes after the note has closed, not inside it.
    expect(leadAt).toBeGreaterThan(html.indexOf("How a country is counted.", noteAt));
  });
});

describe("LeadTitle", () => {
  const title: LeadTitleData = {
    title: "Sinners",
    href: "/movie/1233413/sinners",
    backdropPath: "/still.jpg",
    posterPath: "/poster.jpg",
  };

  it("renders the hook when it has one", () => {
    const html = renderToStaticMarkup(
      <LeadTitle
        title={title}
        caption="7.6 from 2,345 votes"
        hook="Twins come home to Mississippi."
      />
    );
    expect(html).toContain("data-lead-title");
    expect(html).toContain("data-hook");
    expect(html).toContain("Twins come home to Mississippi.");
    expect(html).toContain("7.6 from 2,345 votes");
    expect(html).toContain('href="/movie/1233413/sinners"');
  });

  it("renders no hook element without a hook", () => {
    const html = renderToStaticMarkup(<LeadTitle title={title} hook={null} />);
    expect(html).toContain("data-lead-title");
    expect(html).not.toContain("data-hook");
  });

  it("uses the still, and the poster when there is no still", () => {
    expect(renderToStaticMarkup(<LeadTitle title={title} />)).toContain("still.jpg");
    const noStill = renderToStaticMarkup(<LeadTitle title={{ ...title, backdropPath: null }} />);
    expect(noStill).toContain("poster.jpg");
    expect(noStill).not.toContain("still.jpg");
  });
});

describe("Bar", () => {
  function share(value: number): string {
    const html = renderToStaticMarkup(<Bar share={value} />);
    return html.match(/--share:\s*([^;"]+)/)?.[1] ?? "";
  }

  it("keeps a share between 0 and 1", () => {
    expect(share(0.4)).toBe("0.4");
    expect(share(1.7)).toBe("1");
    expect(share(-2)).toBe("0");
    expect(share(Number.NaN)).toBe("0");
  });

  it("is hidden from screen readers", () => {
    expect(renderToStaticMarkup(<Bar share={0.5} />)).toContain('aria-hidden="true"');
  });
});
