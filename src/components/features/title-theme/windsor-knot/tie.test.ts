import { describe, expect, it } from "vitest";
import { KNOB, knobs, KNOBS, lie, TIED, type Seat } from "./path";
import { NODES, Tie } from "./tie";

const SEAT: Seat = { x: 712, y: 157, k: 1, drop: 357, round: { left: 40, top: 150, width: 520, height: 190 }, lane: [694, 786], words: 370 };
/** The sharpest corner of the silk along its length, degrees. */
const sharpest = (t: Tie) => {
  let most = 0;
  for (let i = 1; i < NODES - 1; i++) {
    const [a, b] = [0, 1].map((n) => [0, 1, 2].map((c) => t.at[(i + n) * 3 + c] - t.at[(i + n - 1) * 3 + c]));
    const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
    most = Math.max(most, (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI);
  }
  return most;
};

describe("the tie", () => {
  it("has the knobs where the steps expect them", () => {
    const list = knobs(SEAT, new Tie(SEAT));
    expect(list).toHaveLength(KNOBS);
    expect(list[KNOB.back].p[0]).toBeLessThan(SEAT.x - 40);
    expect(list[KNOB.behind].p[2]).toBeLessThan(6);
    expect(list[KNOB.top].p[1]).toBeLessThan(SEAT.y - 40);
    expect(list[KNOB.out].p[1]).toBeGreaterThan(SEAT.y + 40);
  });

  it("is tied in the lane beside the title: never over the man, the words or the last letter", () => {
    const tie = new Tie(SEAT);
    tie.strict = true;
    for (tie.made = 0; tie.made < TIED; tie.made += 0.02) {
      tie.step(1 / 60);
      const { free, tip } = lie(SEAT, tie);
      for (let i = 0; i < NODES; i++) {
        if ((i / (NODES - 1)) * tip < free) continue;
        const [x, y] = [tie.at[i * 3], tie.at[i * 3 + 1]];
        const half = Math.abs(tie.side[i * 3]) * tie.wide[i];
        expect(x + half).toBeLessThan(864);
        if (y > SEAT.words) expect(x - half).toBeGreaterThan(616);
        else if (y > 200) expect(x - half).toBeGreaterThan(548);
      }
    }
  });

  it("swings and is pulled about without a sharp corner, and comes back to exactly the same rest", () => {
    const tie = new Tie(SEAT);
    const [before, calm] = [Array.from(tie.at), sharpest(tie)];
    for (let i = 0; i < 40; i++) {
      tie.drag(SEAT.x, 330, i % 8 < 4 ? 60 : -60, 20, 150);
      if (i === 20) tie.push(2, 7, 30);
      tie.step(1 / 60);
      expect(sharpest(tie)).toBeLessThan(calm + 12);
    }
    for (let i = 0; i < 400; i++) tie.step(1 / 60);
    expect(tie.moving).toBe(false);
    expect(Math.max(...before.map((v, i) => Math.abs(v - tie.at[i])))).toBeLessThan(0.01);
    expect(tie.points().every(Number.isFinite)).toBe(true);
  });
});
