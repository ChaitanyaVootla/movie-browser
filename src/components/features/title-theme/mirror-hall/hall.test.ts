import { describe, expect, it } from "vitest";
import { aim, hallFor, PANES } from "./hall";

const INK = { left: 48, top: 168, width: 497, height: 180 };
const PEOPLE = [{ x: 878, y: 130 }, { x: 960, y: 60 }, { x: 900, y: 520 }];

describe("the hall", () => {
  it("turns a pane so that it shows us what it is aimed at", () => {
    const eye = { x: 900, y: 100 };
    const [far, at, z, sees] = [900, 300, 1500, 250];
    const turn = aim(eye, far, at, z, sees);
    // The ray of sight through `at`, thrown back at the pane, comes down in the plane of the title at `sees`.
    const x = eye.x + ((at - eye.x) * z) / far;
    const [dx, dz] = [at - eye.x, far];
    const [nx, nz] = [Math.sin(turn), -Math.cos(turn)];
    const dot = dx * nx + dz * nz;
    const [rx, rz] = [dx - 2 * dot * nx, dz - 2 * dot * nz];
    expect(rz).toBeLessThan(0);
    expect(x + (rx * (far - z)) / rz).toBeCloseTo(sees, 4);
  });

  it("stands behind the title, before him, on every screen", () => {
    for (const width of [768, 1024, 1440, 1920]) {
      const still = { left: width - 960, top: 0, width: 960, height: 540 };
      const h = hallFor(width, 540, INK, still, PEOPLE, false);
      expect(h.panes).toHaveLength(PANES);
      expect(h.end).toBeLessThanOrEqual(PEOPLE[0].x);
      for (const p of h.panes) expect(p.z).toBeGreaterThan(h.far);
      expect(h.back).toBeLessThan(h.far);
    }
  });
});
