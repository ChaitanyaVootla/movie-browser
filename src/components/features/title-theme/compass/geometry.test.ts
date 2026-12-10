import { describe, expect, it } from "vitest";
import { apply, compassBounds, compassGeometry, facesViewer, lidAffine, lidFace, needleAffine, pivotScreen, project } from "./geometry";

const g = compassGeometry(92);

describe("compass geometry", () => {
  it("sees the top and the front from above", () => {
    expect(facesViewer(g, { x: 0, y: 0, z: 1 })).toBe(true);
    expect(facesViewer(g, { x: 0, y: 1, z: 0 })).toBe(true);
    expect(facesViewer(g, { x: 0, y: -1, z: 0 })).toBe(false);
    expect(facesViewer(g, { x: 0, y: 0, z: -1 })).toBe(false);
  });
  it("foreshortens depth but not width", () => {
    const a = project(g, { x: 0, y: -40, z: 0 });
    const b = project(g, { x: 0, y: 40, z: 0 });
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(80);
    expect(b.y).toBeGreaterThan(a.y);
  });
  it("lies the open lid back above the box and closes it over the box", () => {
    expect(lidFace(g, g.lidOpen)).toBe("inside");
    expect(lidFace(g, 0)).toBe("outside");
    const open = lidAffine(g, g.lidOpen, "inside");
    const tipOpen = apply(open, g.W / 2, g.D);
    const hinge = apply(open, g.W / 2, 0);
    expect(tipOpen.y).toBeLessThan(hinge.y - g.D * 0.4);
    const shut = lidAffine(g, 0, "outside");
    const tipShut = apply(shut, g.W / 2, g.D);
    expect(tipShut.y).toBeGreaterThan(hinge.y + g.D * 0.5);
  });
  it("lays the needle on the dial: its tip points where the angle says on screen", () => {
    const m = needleAffine(g, 0, 10, 5);
    const pivot = apply(m, 10, 5);
    const p = pivotScreen(g);
    expect(pivot.x).toBeCloseTo(p.x);
    expect(pivot.y).toBeCloseTo(p.y);
    const tip = apply(m, 40, 5);
    expect(tip.x).toBeGreaterThan(pivot.x + 25);
    const down = apply(needleAffine(g, Math.PI / 2, 10, 5), 40, 5);
    expect(down.y).toBeGreaterThan(p.y + 20);
    expect(down.y - p.y).toBeLessThan(30);
  });
  it("bounds include the open lid", () => {
    const open = compassBounds(g);
    const shut = compassBounds(g, 0);
    expect(open.top).toBeLessThan(shut.top - 30);
  });
});
