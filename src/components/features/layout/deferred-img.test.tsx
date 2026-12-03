import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { DeferredImg } from "./deferred-img";
import { DeferArtUntilLoad } from "@/components/features/home/defer-art";
import { BLANK_IMG, __resetPageLoadForTests } from "@/hooks/use-after-page-load";

const SRC = "https://image.tmdb.org/t/p/w300/abc.jpg";

describe("DeferredImg", () => {
  beforeEach(() => {
    Object.defineProperty(document, "readyState", { value: "loading", configurable: true });
    __resetPageLoadForTests(false);
  });
  afterEach(() => {
    Object.defineProperty(document, "readyState", { value: "complete", configurable: true });
    __resetPageLoadForTests(true);
  });

  it("is an ordinary image outside a deferring page", () => {
    const html = renderToString(<DeferredImg src={SRC} srcSet={`${SRC} 1x`} alt="x" />);
    expect(html).toContain(SRC);
    expect(html.toLowerCase()).toContain("srcset");
  });

  it("requests nothing in the server HTML inside DeferArtUntilLoad", () => {
    const html = renderToString(
      <DeferArtUntilLoad>
        <DeferredImg src={SRC} srcSet={`${SRC} 1x`} alt="" />
      </DeferArtUntilLoad>
    );
    expect(html).not.toContain(SRC);
    expect(html.toLowerCase()).not.toContain("srcset");
    expect(html).toContain(BLANK_IMG);
  });

  it("swaps to the real source at the page's load event", () => {
    const { container } = render(
      <DeferArtUntilLoad>
        <DeferredImg src={SRC} alt="" />
      </DeferArtUntilLoad>
    );
    expect(container.querySelector("img")?.getAttribute("src")).toBe(BLANK_IMG);
    act(() => {
      window.dispatchEvent(new Event("load"));
    });
    expect(container.querySelector("img")?.getAttribute("src")).toBe(SRC);
  });
});
