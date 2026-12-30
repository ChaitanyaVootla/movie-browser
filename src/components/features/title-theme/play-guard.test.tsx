/* eslint-disable @next/next/no-img-element -- plain images are what the guard has to handle */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlayGuard } from "./play-guard";

afterEach(cleanup);

function hero() {
  const { container, unmount } = render(
    <section>
      <PlayGuard />
      <img alt="logo" src="data:," />
      <p>A tagline</p>
      <a href="#x">
        <img alt="linked" src="data:," />
      </a>
    </section>,
  );
  const start = (down: Element, type: string, on: Element = down) => {
    down.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    const e = new Event(type, { bubbles: true, cancelable: true });
    on.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const pick = (q: string) => container.querySelector(q) as Element;
  return { start, pick, unmount };
}

describe("PlayGuard", () => {
  it("keeps a drag over the hero from marking the logo and the tagline", () => {
    const h = hero();
    expect(h.start(h.pick("section"), "selectstart", h.pick("p"))).toBe(true);
    expect(h.start(h.pick("img[alt=logo]"), "dragstart")).toBe(true);
  });

  it("leaves text and links to the visitor", () => {
    const h = hero();
    expect(h.start(h.pick("p"), "selectstart")).toBe(false);
    expect(h.start(h.pick("img[alt=linked]"), "dragstart")).toBe(false);
  });

  it("lets go when the hero leaves", () => {
    const h = hero();
    const section = h.pick("section");
    h.unmount();
    expect(h.start(section, "selectstart")).toBe(false);
  });
});
