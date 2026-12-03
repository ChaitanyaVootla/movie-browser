/**
 * The shared theater (home Trailers + title-page Videos): each part once at
 * every width, the caption moved by grid placement (not duplicated), and the
 * queue cell as the size container the list's shapes query.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TheaterLayout } from "./theater-layout";
import {
  THEATER_CAPTION,
  THEATER_GRID_BASE,
  THEATER_QUEUE_CELL,
  THEATER_QUEUE_CONTROL,
  THEATER_QUEUE_LIST,
  THEATER_QUEUE_THUMB,
} from "./theater-classes";

function html(props: Partial<Parameters<typeof TheaterLayout>[0]> = {}) {
  return render(
    <TheaterLayout
      heading={<h2>Trailers</h2>}
      stage={<span data-probe="stage" />}
      caption={<span data-probe="caption" />}
      queue={<ul data-probe="queue" />}
      queueCount={3}
      {...props}
    />
  ).container;
}

afterEach(cleanup);

describe("TheaterLayout", () => {
  it("renders the stage, the caption and the queue exactly once", () => {
    const root = html();
    for (const part of ["stage", "caption", "queue"]) {
      expect(root.querySelectorAll(`[data-theater-${part}]`)).toHaveLength(1);
      expect(root.querySelectorAll(`[data-probe="${part}"]`)).toHaveLength(1);
    }
  });

  it("lays the caption over the stage from 1280px by grid placement", () => {
    expect(THEATER_CAPTION).toContain("[grid-area:caption]");
    expect(THEATER_CAPTION).toContain("xl:[grid-area:stage]");
    expect(THEATER_CAPTION).toContain("xl:self-end");
    expect(THEATER_GRID_BASE).toContain("xl:[grid-template-areas:'stage_queue']");
    // The stage never grows past 1120px; the queue takes the rest of the row.
    expect(THEATER_GRID_BASE).toContain("lg:grid-cols-[minmax(0,1120px)_minmax(20rem,1fr)]");
  });

  it("hides only the OVERLAY caption while a player needs the whole frame", () => {
    const caption = (root: HTMLElement) =>
      root.querySelector("[data-theater-caption]")?.getAttribute("class") ?? "";
    expect(caption(html())).not.toMatch(/(^|\s)xl:hidden(\s|$)/);
    const playing = caption(html({ hideOverlayCaption: true }));
    expect(playing).toMatch(/(^|\s)xl:hidden(\s|$)/);
    // Under the stage (below 1280px) it stays.
    expect(playing).not.toMatch(/(^|\s)hidden(\s|$)/);
  });

  it("puts the queue strip or the caption first on phones", () => {
    const grid = (root: HTMLElement) =>
      root.querySelector("[data-theater-stage]")?.parentElement?.getAttribute("class") ?? "";
    const classes = (root: HTMLElement) => grid(root).split(/\s+/);
    expect(classes(html())).toContain("[grid-template-areas:'stage'_'queue'_'caption']");
    expect(classes(html({ phoneOrder: "caption-first" }))).toContain(
      "[grid-template-areas:'stage'_'caption'_'queue']"
    );
  });

  it("makes the queue cell the size container the list and entries query", () => {
    expect(THEATER_QUEUE_CELL).toContain("@container/queue");
    for (const cls of [THEATER_QUEUE_LIST, THEATER_QUEUE_CONTROL, THEATER_QUEUE_THUMB]) {
      expect(cls).toContain("lg:@min-[39rem]/queue:");
    }
  });
});
