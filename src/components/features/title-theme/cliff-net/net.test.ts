import { describe, expect, it } from "vitest";
import { Net, type Weave } from "./net";
import { drawLine, drawNet, ringsOf, Ropes } from "./ropes";

const weave: Weave = { xs: [0, 95, 190, 285, 380], ys: [0, 95, 190, 285, 380, 475], firm: [2], from: 60, to: 300, r: 8 };
const run = (net: Net, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) net.step(1 / 60);
};

describe("the net on the cliff", () => {
  it("answers a tug and hangs still again", () => {
    const net = new Net(weave);
    net.jerk(4, 4, 0, 1100, 0);
    run(net, 0.1);
    expect(net.shift(2, 190)[1]).toBeGreaterThan(8);
    run(net, 6);
    expect(net.moving).toBe(false);
    expect(Math.abs(net.off[net.at(4, 4) + 1])).toBeLessThan(1.5);
  });

  it("goes with the hand, slips out of it when pulled too far, and never tears", () => {
    const net = new Net(weave);
    expect(net.pull({ x: 190, y: 190 }, { x: 230, y: 200 })).toBeNull();
    run(net, 0.5);
    expect(net.held).toBe(true);
    expect(net.shift(2, 190)[0]).toBeGreaterThan(20);
    expect(net.pull({ x: 230, y: 200 }, { x: 400, y: 200 })).not.toBeNull();
    expect(net.held).toBe(false);
    expect(net.off.every((v) => Math.abs(v) <= 150)).toBe(true);
  });

  it("fills exactly the corners its mesh was made with", () => {
    const net = new Net(weave);
    const ropes = new Ropes(ringsOf(net.across, net.down));
    const order: number[] = [];
    drawNet(ropes, net, order);
    drawLine(ropes, { x: 0, low: 100, sway: 0, weight: 0, turn: 0, r: 8 }, order);
    const corners = ropes.points.length / 11;
    expect(Math.max(...order)).toBe(corners - 1);
    expect(corners).toBeLessThan(65536);
    expect(ropes.points.every(Number.isFinite)).toBe(true);
  });
});
