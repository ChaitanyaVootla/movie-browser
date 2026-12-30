import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { Carried } from "./carry";
import { placeOf } from "./magnifier";
import { scrawls } from "./marks";

const scene = (over: Partial<SurfaceScene>): SurfaceScene =>
  ({
    width: 1440, height: 580, phone: false, texts: [], people: [], corner: { x: 0, y: 0 },
    ink: { left: 48, top: 247, width: 500, height: 77 }, still: { left: 478, top: 0, width: 962, height: 541 }, ...over,
  }) as SurfaceScene;

describe("where the glass lies", () => {
  it("lies on the last letter with its handle before the men where there is room, else on the first with the handle up", () => {
    const wide = placeOf(scene({}));
    expect(wide.home.x + wide.r + 158 * wide.k).toBeLessThan(478 + 0.462 * 962);
    const narrow = placeOf(scene({ width: 1024, height: 461, ink: { left: 48, top: 170, width: 500, height: 77 }, still: { left: 205, top: 0, width: 819, height: 461 } }));
    expect(narrow.home.x).toBeLessThan(100);
    expect(narrow.turn).toBeLessThan(-1.2);
  });
});

describe("Carried", () => {
  it("goes where the hand wants it, hops when it is laid down and then lies still", () => {
    const glass = new Carried({ x: 100, y: 100 }, 0.17);
    let landed = 0;
    glass.landed = () => landed++;
    glass.go(400, 160, 1);
    for (let i = 0; i < 90; i++) glass.step(1 / 60);
    expect(glass.lift).toBeGreaterThan(0.8);
    expect(Math.abs(glass.x - 400)).toBeLessThan(4);
    glass.lay();
    for (let i = 0; i < 300 && !glass.resting; i++) glass.step(1 / 60);
    expect(landed).toBeGreaterThan(0);
    expect(glass.resting).toBe(true);
    expect([glass.x, glass.y, glass.turn]).toEqual([400, 160, 0.17]);
  });
});

describe("scrawls", () => {
  it("puts all strokes in one row and says where each word is", () => {
    const { strokes, spans } = scrawls(["IOU", "RACHE"]);
    expect(spans[0].to).toBe(spans[1].from);
    expect(spans[1].to).toBe(strokes.length);
    const last = strokes[spans[1].to - 1];
    expect(Math.max(last[0], last[2])).toBeLessThanOrEqual(spans[1].wide);
  });
});
