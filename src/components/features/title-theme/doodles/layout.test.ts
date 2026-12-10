import { describe, expect, it } from "vitest";
import { containRect, DOODLE_KINDS, overlaps, parseObjectPosition, planDoodle, rejectReason, stickmanPose, type DoodleTargets } from "./layout";
import { boundsOf } from "./shapes";

/** The Deadpool hero as measured at 1440x900 (layer space). */
const DESK: DoodleTargets = {
  width: 1425,
  height: 540,
  phone: false,
  logo: { x: 48, y: 238, w: 498, h: 93 },
  rating: { x: 48, y: 394, w: 67, h: 32 },
  trailer: { x: 48, y: 554, w: 85, h: 32 },
  watch: { x: 48, y: 466, w: 155, h: 42 },
  keepOut: [
    { x: 48, y: 362, w: 90, h: 20 },
    { x: 48, y: 394, w: 67, h: 32 },
    { x: 62, y: 438, w: 57, h: 16 },
    { x: 48, y: 466, w: 155, h: 42 },
    { x: 48, y: 554, w: 85, h: 32 },
    { x: 141, y: 552, w: 103, h: 36 },
    { x: 252, y: 554, w: 110, h: 32 },
    { x: 48, y: 604, w: 659, h: 62 },
  ],
};

/** The same hero on a 390x844 phone. */
const PHONE: DoodleTargets = {
  width: 390,
  height: 413,
  phone: true,
  logo: { x: 65, y: 187, w: 260, h: 49 },
  rating: { x: 162, y: 275, w: 67, h: 32 },
  trailer: { x: 41, y: 423, w: 84, h: 32 },
  watch: { x: 117, y: 339, w: 155, h: 42 },
  keepOut: [
    { x: 150, y: 247, w: 90, h: 21 },
    { x: 162, y: 275, w: 67, h: 32 },
    { x: 157, y: 315, w: 73, h: 16 },
    { x: 117, y: 339, w: 155, h: 42 },
    { x: 41, y: 423, w: 84, h: 32 },
    { x: 132, y: 421, w: 44, h: 36 },
  ],
};

const opts = { size: 1, seed: 11 };

describe("doodle layout", () => {
  it("fits every one of the 8 doodles on the desktop hero, left of the seam, under the navbar", () => {
    for (const kind of DOODLE_KINDS) {
      const p = planDoodle(kind, DESK, opts);
      expect(p, kind).not.toBeNull();
      if (!p) continue;
      expect(p.box.x + p.box.w).toBeLessThan(DESK.width * 0.48);
      expect(p.box.y).toBeGreaterThan(64);
    }
  });

  it("never puts ink on a button or a line of text", () => {
    for (const kind of DOODLE_KINDS) {
      const p = planDoodle(kind, DESK, opts);
      if (!p) continue;
      for (const s of p.strokes)
        for (const [x, y] of s.pts)
          for (const r of DESK.keepOut) {
            const inside = x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
            expect(inside, `${kind} at ${x.toFixed(0)},${y.toFixed(0)}`).toBe(false);
          }
    }
  });

  it("rings the logo's last letters with the heart and stands the figure on the logo", () => {
    const L = DESK.logo;
    if (!L) throw new Error("no logo");
    const heart = planDoodle("heart", DESK, opts);
    expect(heart).not.toBeNull();
    if (heart) {
      const cx = heart.box.x + heart.box.w / 2;
      expect(cx).toBeGreaterThan(L.x + L.w * 0.75);
      expect(heart.box.y).toBeLessThan(L.y);
      expect(heart.box.y + heart.box.h).toBeGreaterThan(L.y + L.h);
    }
    const fig = planDoodle("stickman", DESK, opts);
    expect(fig).not.toBeNull();
    if (fig) expect(Math.abs(fig.box.y + fig.box.h - L.y)).toBeLessThan(6);
  });

  it("points the arrow's head at the Trailer button", () => {
    const p = planDoodle("arrow", DESK, opts);
    const T = DESK.trailer;
    if (!p || !T) throw new Error("no arrow");
    const head = p.strokes[p.strokes.length - 1].pts;
    const tip = head[Math.floor(head.length / 2)];
    expect(tip[0]).toBeGreaterThan(T.x);
    expect(tip[0]).toBeLessThan(T.x + T.w);
    // It points at the button and stops short of it: never touching a control.
    expect(T.y - tip[1]).toBeGreaterThan(6);
    expect(T.y - tip[1]).toBeLessThan(26);
    for (const st of p.strokes) for (const [x, y] of st.pts) {
      const inside = x > T.x - 6 && x < T.x + T.w + 6 && y > T.y - 6 && y < T.y + T.h + 6;
      expect(inside).toBe(false);
    }
  });

  it("phone: no arrow (it wrapped round the Trailer button), and no doodle within 5px of a control", () => {
    expect(planDoodle("arrow", PHONE, opts)).toBeNull();
    for (const kind of DOODLE_KINDS) {
      for (const seed of [1, 11, 23]) {
        const p = planDoodle(kind, PHONE, { ...opts, seed });
        if (!p) continue;
        for (const st of p.strokes) for (const [x, y] of st.pts) {
          for (const r of PHONE.keepOut) {
            const inside = x > r.x - 5 && x < r.x + r.w + 5 && y > r.y - 5 && y < r.y + r.h + 5;
            expect(inside, kind).toBe(false);
          }
        }
      }
    }
  });

  it("falls back to the Watch row when there is no trailer", () => {
    expect(planDoodle("arrow", { ...DESK, trailer: null }, opts)).not.toBeNull();
    expect(planDoodle("arrow", { ...DESK, trailer: null, watch: null }, opts)).toBeNull();
  });

  it("rejects a doodle that would land on text, or right of the seam", () => {
    const blocked = { ...DESK, keepOut: [...DESK.keepOut, { x: 120, y: 390, w: 80, h: 40 }] };
    expect(planDoodle("star", blocked, opts)).toBeNull();
    const narrow = { ...DESK, width: 900 };
    expect(planDoodle("heart", narrow, opts)).toBeNull();
    const p = planDoodle("unicorn", DESK, opts);
    if (!p) throw new Error("no unicorn");
    expect(rejectReason("unicorn", p.strokes, { ...DESK, keepOut: [{ ...p.box }] })).toBe("covers-ui");
  });

  it("puts the figure in the phone's text block, clear of the picture", () => {
    const fig = planDoodle("stickman", PHONE, opts);
    expect(fig).not.toBeNull();
    if (!fig) return;
    expect(fig.box.y).toBeGreaterThan(PHONE.logo ? PHONE.logo.y + PHONE.logo.h : 0);
    expect(fig.box.x + fig.box.w).toBeLessThan(PHONE.width);
    expect(planDoodle("heart", PHONE, opts)).not.toBeNull();
    expect(planDoodle("tally", PHONE, opts)).toBeNull();
  });

  it("has every pose of the figure at the same spot", () => {
    const rest = stickmanPose(DESK, opts, "rest");
    const cover = stickmanPose(DESK, opts, "cover");
    if (!rest || !cover) throw new Error("no figure");
    const a = boundsOf(rest);
    const b = boundsOf(cover);
    expect(Math.abs(a.y + a.h - (b.y + b.h))).toBeLessThan(4);
    expect(rest.some((s) => s.ink === "white")).toBe(true); // his eyes
    expect(cover.some((s) => s.ink === "white")).toBe(false); // covered
  });

  it("is deterministic per seed", () => {
    expect(planDoodle("unicorn", DESK, opts)).toEqual(planDoodle("unicorn", DESK, opts));
  });

  it("knows boxes that overlap", () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 15, y: 0, w: 10, h: 10 }, 10)).toBe(true);
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 40, y: 0, w: 10, h: 10 }, 10)).toBe(false);
  });

  it("finds a contained logo inside its <img> box", () => {
    const r = containRect({ x: 0, y: 0, w: 600, h: 100 }, 1000, 100, "contain", { x: 0, y: 0.5 });
    expect(r).toEqual({ x: 0, y: 20, w: 600, h: 60 });
    expect(containRect({ x: 0, y: 0, w: 10, h: 10 }, 0, 0, "contain")).toEqual({ x: 0, y: 0, w: 10, h: 10 });
    expect(parseObjectPosition("0% 50%")).toEqual({ x: 0, y: 0.5 });
    expect(parseObjectPosition("left center")).toEqual({ x: 0, y: 0.5 });
    expect(parseObjectPosition("")).toEqual({ x: 0.5, y: 0.5 });
  });
});
