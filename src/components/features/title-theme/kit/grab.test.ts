import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGrab, type Grab, type GrabOptions } from "./grab";

let surface: HTMLElement;
let grab: Grab;
const press = vi.fn((x: number) => x < 100);
const release = vi.fn();

function mount(extra: Partial<GrabOptions> = {}): void {
  grab = createGrab({ surface, enabled: () => true, toLocal: (x, y) => ({ x, y }), cursor: (x) => (x < 100 ? "grab" : null), press, release, ...extra });
}
const fire = (type: string, x = 0, y = 0, target: EventTarget = surface) =>
  target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, isPrimary: true, bubbles: true }));

beforeEach(() => {
  surface = document.createElement("section");
  document.body.append(surface);
  press.mockClear();
  release.mockClear();
});
afterEach(() => {
  grab.dispose();
  surface.remove();
});

describe("createGrab", () => {
  it("shows the hand only over the prop, and never over the page's own controls", () => {
    mount();
    grab.moved(50, 0, surface);
    expect(surface.style.cursor).toBe("grab");
    grab.moved(200, 0, surface);
    expect(surface.style.cursor).toBe("");
    const link = document.createElement("button");
    surface.append(link);
    grab.moved(50, 0, link);
    expect(surface.style.cursor).toBe("");
  });

  it("holds from press to release, and swallows only the click that ends a real drag", () => {
    mount();
    fire("pointerdown", 50);
    expect(grab.held()).toBe(true);
    expect(surface.style.cursor).toBe("grabbing");
    grab.moved(53, 0, surface);
    fire("pointerup", 53);
    expect(grab.swallowsClick(performance.now())).toBe(false);

    fire("pointerdown", 50);
    grab.moved(90, 0, surface);
    fire("pointerup", 90);
    expect(release).toHaveBeenCalledTimes(2);
    expect(grab.held()).toBe(false);
    expect(grab.swallowsClick(performance.now())).toBe(true);
    expect(grab.swallowsClick(performance.now())).toBe(false);
  });

  it("leaves a press beside the prop, or on a control, to the page", () => {
    mount();
    fire("pointerdown", 300);
    expect(grab.held()).toBe(false);
    const button = document.createElement("button");
    surface.append(button);
    fire("pointerdown", 50, 0, button);
    expect(grab.held()).toBe(false);
  });

  it("lets go when the finger turns out to be scrolling", () => {
    mount();
    fire("pointerdown", 50);
    fire("pointercancel", 50);
    expect(grab.held()).toBe(false);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("keeps the page scrolling up and down on phones, and cleans up", () => {
    mount();
    expect(surface.style.touchAction).toBe("pan-y pinch-zoom");
    grab.dispose();
    expect(surface.style.touchAction).toBe("");
  });

  it("stops text selection only while held", () => {
    mount();
    const select = () => {
      const e = new Event("selectstart", { bubbles: true, cancelable: true });
      surface.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(select()).toBe(false);
    fire("pointerdown", 50);
    expect(select()).toBe(true);
    fire("pointerup", 50);
    expect(select()).toBe(false);
  });
});
