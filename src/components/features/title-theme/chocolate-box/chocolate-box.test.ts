import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { boxOn, HIM, roomFor, type Page } from "./layout";
import { CHOCOLATE_BOX_DEFAULTS } from "./params";
import { lidPose, newLid } from "./lid";
import { createPlay, ORDER, type Play } from "./play";
import { project } from "./camera";
import { still } from "./solid";
import { MANY, STICKY } from "./sorts";

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const PAGES: Record<string, Page> = {
  desk: { width: 1440, height: 540, phone: false, ink: rect(48, 122, 321, 180), words: rect(48, 334, 576, 46), still: rect(480, 0, 960, 540) },
  small: { width: 1280, height: 432, phone: false, ink: rect(48, 14, 321, 180), words: rect(48, 226, 576, 46), still: rect(512, 0, 768, 432) },
  wide: { width: 1920, height: 648, phone: false, ink: rect(48, 230, 321, 180), words: rect(48, 442, 576, 46), still: rect(768, 0, 1152, 648) },
  pad: { width: 1024, height: 461, phone: false, ink: rect(48, 42, 321, 180), words: rect(48, 254, 576, 46), still: rect(205, 0, 819, 461) },
  phone: { width: 390, height: 467, phone: true, ink: rect(124, 187, 143, 80), words: rect(16, 279, 358, 39), still: rect(0, 0, 390, 219) },
};

describe("layout", () => {
  it.each(["desk", "small", "wide"])("keeps the box clear of the words and of him (%s)", (name) => {
    const p = PAGES[name];
    const r = roomFor(p);
    const b = boxOn(r.view, r.yaw);
    expect(b.left).toBeGreaterThan(48 + 576);
    const him = p.still.left + r.aside.x + p.still.width * r.aside.scale * HIM.left;
    expect(him).toBeGreaterThan(b.left + b.width - 12);
    expect(p.still.left + r.aside.x + p.still.width * r.aside.scale * HIM.right).toBeLessThanOrEqual(p.width);
  });
  it("keeps under the words where there is no room beside them, and takes the lid away", () => {
    const r = roomFor(PAGES.pad);
    const b = boxOn(r.view, r.yaw);
    expect(b.top).toBeGreaterThan(254 + 46);
    const away = still();
    lidPose({ ...newLid(), u: 1 }, r, away);
    expect(project(r.view, away.x, away.y, away.z).y).toBeLessThan(-150);
  });
  it("lies above the title on a phone", () => {
    const r = roomFor(PAGES.phone);
    const b = boxOn(r.view, r.yaw);
    expect(b.top + b.height).toBeLessThanOrEqual(PAGES.phone.ink.top + 4);
    expect(b.left + b.width).toBeLessThanOrEqual(390);
  });
});

const run = (p: Play, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) p.step(1 / 60);
};
const opened = () => {
  const p = createPlay(CHOCOLATE_BOX_DEFAULTS, createRng(3));
  const room = roomFor(PAGES.desk);
  p.room(room);
  p.force("open");
  p.force("calm");
  run(p, 1.5);
  const on = (i: number) => {
    const b = p.pieces[i].h[0];
    return project(room.view, b.x, b.y + 0.2, b.z);
  };
  return { p, on };
};

describe("play", () => {
  it("opens by itself, breaks one, and comes to rest", () => {
    const p = createPlay(CHOCOLATE_BOX_DEFAULTS, createRng(3));
    p.room(roomFor(PAGES.desk));
    p.force("calm");
    run(p, 9);
    expect(p.pieces.filter((q) => q.open)).toHaveLength(1);
    expect(p.busy()).toBe(false);
  });
  it("has something else in it every time", () => {
    const { p, on } = opened();
    const at = on(5);
    p.click(at.x, at.y);
    run(p, 4.5);
    const first = p.pieces[5].fill;
    p.click(at.x, at.y);
    run(p, 1.5);
    ORDER.slice(1, 3).forEach((f) => expect(STICKY[f]).toBeDefined());
    expect([first, p.pieces[5].fill]).toEqual(ORDER.slice(0, 2));
  });
  it("tears in two when it is pulled away, and both halves find home again", () => {
    const { p, on } = opened();
    const at = on(5);
    p.press(5, at.x, at.y);
    for (let i = 1; i <= 20; i++) {
      p.drag(at.x, at.y - i * 14);
      p.step(1 / 60);
    }
    run(p, 0.3);
    expect(p.pieces[5].half).toBe("hangs");
    expect(p.threadCount).toBeGreaterThan(2);
    p.release();
    run(p, 5);
    const [a, b] = p.pieces[5].h;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.4);
    expect(p.busy()).toBe(false);
  });
  it("counts every click, also three quick ones at the same spot", () => {
    const { p, on } = opened();
    const at = on(5);
    for (let i = 0; i < 2; i++) {
      p.click(at.x, at.y);
      run(p, 0.6);
    }
    expect(p.pieces.filter((q) => q.act.kind === "take")).toHaveLength(2);
    expect(p.click(at.x, at.y)).toBe(true);
    run(p, 2.6);
    expect(p.pieces.every((q) => q.open)).toBe(true);
  });
  it("shows all twelve on the third go, then shuts and is full again", () => {
    const { p, on } = opened();
    for (const i of [4, 5]) {
      p.click(on(i).x, on(i).y);
      run(p, 4.5);
    }
    p.click(on(6).x, on(6).y);
    run(p, 2.6);
    expect(new Set(p.pieces.map((q) => q.fill)).size).toBe(MANY);
    expect(p.pieces.every((q) => q.open)).toBe(true);
    run(p, 11);
    expect(p.pieces.some((q) => q.open)).toBe(false);
    expect(p.busy()).toBe(false);
  });
});
