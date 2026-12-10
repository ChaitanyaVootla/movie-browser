import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { INTERSTELLAR } from "@/lib/universes/interstellar";
import { Explorer, type TourStep } from "./explorer";
import {
  EINSTEIN_RS,
  ELEVATION_HIGH,
  ELEVATION_LOW,
  MARKING_COPY,
  markingFrame,
  MARKINGS,
  stagePlace,
  ZOOM_MAX,
  ZOOM_MIN,
} from "./markings";
import { TOUR_SCENES, tourFrame } from "./tour";

vi.mock("next/dynamic", () => ({ default: () => () => null }));

const tour: TourStep[] = INTERSTELLAR.steps.map((step) => ({
  id: step.id,
  heading: step.heading,
  body: step.body[0] ?? "",
  pose: { elevationDeg: step.pose.elevationDeg, zoom: step.pose.zoom },
}));

describe("the tour", () => {
  it("has a scene for every step, and no scene without a step", () => {
    expect(tour.map((s) => s.id).sort()).toEqual(Object.keys(TOUR_SCENES).sort());
  });

  it("keeps every camera inside the limits, level, on both layouts", () => {
    for (const step of INTERSTELLAR.steps) {
      expect(step.pose.rollDeg).toBe(0);
      for (const wide of [true, false]) {
        const frame = tourFrame(step.id, step.pose, wide);
        expect(frame.elevationDeg).toBeGreaterThanOrEqual(ELEVATION_LOW);
        expect(frame.elevationDeg).toBeLessThanOrEqual(ELEVATION_HIGH);
        expect(frame.zoom).toBeGreaterThanOrEqual(ZOOM_MIN);
        expect(frame.zoom).toBeLessThanOrEqual(ZOOM_MAX);
      }
    }
  });

  it("looks from the side, from above and from below", () => {
    const heights = INTERSTELLAR.steps.map((s) => s.pose.elevationDeg);
    expect(Math.min(...heights)).toBeLessThan(-5);
    expect(Math.max(...heights)).toBeGreaterThan(45);
    expect(heights.some((h) => Math.abs(h) < 1)).toBe(true);
  });

  it("fits the whole Einstein ring when a view is about the ring", () => {
    for (const [w, h] of [
      [1440, 900],
      [390, 312],
    ] as const) {
      const wide = w >= 1024;
      const place = stagePlace(w, h);
      const frames = [markingFrame("ring", wide, -3.6)];
      const lensing = INTERSTELLAR.steps.find((s) => s.id === "lensing");
      if (lensing) frames.push(tourFrame("lensing", lensing.pose, wide));
      for (const frame of frames) {
        const k = place.k * frame.zoom;
        const cy = place.cy + frame.fy * k;
        expect(cy - EINSTEIN_RS * k, `top at ${w}`).toBeGreaterThanOrEqual(wide ? 150 : -40);
        expect(cy + EINSTEIN_RS * k, `bottom at ${w}`).toBeLessThanOrEqual(h + (wide ? 0 : 40));
      }
    }
  });
});

describe("the markings", () => {
  it("has a card and a framing for every dot", () => {
    expect(MARKING_COPY.map((m) => m.id)).toEqual(MARKINGS.map((m) => m.id));
    for (const marking of MARKINGS) {
      const frame = markingFrame(marking.id, true, -3.6);
      expect(frame.zoom).toBeGreaterThan(0.8);
      expect(frame.zoom).toBeLessThan(3);
    }
  });
});

describe("the explorer's server HTML", () => {
  const html = renderToStaticMarkup(
    <Explorer tour={tour} heading={<h1 id="science-heading">Title</h1>} foot={<p>Lead</p>} drawing={<svg />} />
  );

  it("holds every tour step and every marking card, whichever one shows", () => {
    for (const step of tour) expect(html).toContain(step.heading.replace(/'/g, "&#x27;"));
    for (const marking of MARKING_COPY) expect(html).toContain(marking.heading.replace(/'/g, "&#x27;"));
  });

  it("opens on the tour's first step with the film's light and no spin", () => {
    expect(html).toContain('data-light="film"');
    expect(html).toMatch(/1 of 7/);
    expect(html).toContain("Put the disk back");
  });

  it("gives every marking a named button", () => {
    for (const marking of MARKINGS) expect(html).toContain(`data-marking="${marking.id}"`);
    expect(html).toContain("Zoom in");
    expect(html).toContain("Reset the view");
  });
});
