import { describe, expect, it } from "vitest";
import { balloonScene, faceOverlap, imagePoint, MAX_LEAN, MIN_COUNT, profileFromAlpha, profileMin, profileTop, type Profile } from "./layout";

/** A stand-in for Up's logo: a slanted bar rising to the left, empty above its right half. */
function slantedLogo(): Profile {
  const x0 = 48;
  const step = 2;
  const n = 188; // 48..422
  const tops = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step;
    tops[i] = x < 150 ? 260 - (x - 48) * 0.7 : 188 + (x - 150) * 0.3;
  }
  return { x0, step, tops };
}

const DESK = { width: 1440, height: 540, phone: false, size: 1, side: 1, count: 16, faces: [] };

describe("profile", () => {
  it("reads the top edge of an alpha mask into layer space", () => {
    const w = 10;
    const h = 10;
    const a = new Uint8Array(w * h);
    for (let y = 4; y < h; y++) for (let x = 0; x < 5; x++) a[y * w + x] = 255;
    const p = profileFromAlpha(a, w, h, { left: 100, top: 50, width: 100, height: 100 }, 10);
    expect(p).not.toBeNull();
    expect(profileTop(p, 100)).toBeCloseTo(90);
    expect(profileTop(p, 180)).toBe(Infinity);
    expect(profileTop(p, 20)).toBe(Infinity);
    expect(profileMin(p, 100, 200)).toBeCloseTo(90);
  });

  it("an empty mask has no profile", () => {
    expect(profileFromAlpha(new Uint8Array(100), 10, 10, { left: 0, top: 0, width: 100, height: 100 })).toBeNull();
  });

  it("maps an image point through object-fit contain with object-position left", () => {
    const p = imagePoint({ left: 0, top: 0, width: 400, height: 200 }, { w: 500, h: 192 }, "contain", { x: 0, y: 0.5 }, 1, 1);
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeCloseTo(100 + (192 * 0.8) / 2);
  });
});

describe("balloonScene", () => {
  it("desktop: knot on a letter's top edge, the bunch above it, under the navbar, with free string between", () => {
    const profile = slantedLogo();
    const s = balloonScene({ ...DESK, logo: { left: 48, top: 188, width: 374, height: 140 }, profile });
    expect(s.knot.y).toBeCloseTo(profileTop(profile, s.knot.x) + 1.5, 0);
    const top = s.bunch.cy - s.bunch.ry;
    const bottom = s.bunch.cy + s.bunch.ry;
    expect(top).toBeGreaterThanOrEqual(s.ceiling - 1);
    expect(s.ceiling).toBeGreaterThanOrEqual(64);
    // Strings you can count: at least ~2 radii of free string under the bunch.
    expect(s.knot.y - bottom).toBeGreaterThanOrEqual(s.r * 2 - 0.5);
    // Never resting on the letters.
    expect(bottom).toBeLessThan(profileMin(profile, s.bunch.cx - s.bunch.rx, s.bunch.cx + s.bunch.rx));
    // Plainly visible: the bunch is at least ~20% of the hero's height and the balloons >= 24px across.
    expect(s.bunch.ry * 2).toBeGreaterThan(540 * 0.2);
    expect(s.r * 2).toBeGreaterThanOrEqual(24);
  });

  it("keeps the bunch off a face", () => {
    const profile = slantedLogo();
    const face = { x: 470, y: 130, r: 90 };
    const s = balloonScene({ ...DESK, logo: { left: 48, top: 188, width: 374, height: 140 }, profile, faces: [face] });
    const nx = Math.max(s.bunch.cx - s.bunch.rx, Math.min(face.x, s.bunch.cx + s.bunch.rx));
    const ny = Math.max(s.bunch.cy - s.bunch.ry, Math.min(face.y, s.bunch.cy + s.bunch.ry));
    expect(Math.hypot(face.x - nx, face.y - ny)).toBeGreaterThan(face.r - s.r);
  });

  // Up on a 390px phone: the picture's faces measured from the still (Russell, Carl), the logo under them.
  const phoneProfile: Profile = { x0: 90, step: 2, tops: new Float32Array(106).map((_, i) => (i < 40 ? 230 - i * 1.1 : 188 + (i - 40) * 0.8)) };
  const phoneFaces = [
    { x: 107, y: 136, r: 58.5 },
    { x: 234, y: 66, r: 66.3 },
  ];
  const PHONE = { width: 390, height: 840, phone: true, size: 1, side: 1, count: 14, logo: { left: 90, top: 185, width: 212, height: 80 } };

  it("phone: the bunch goes up (at most 25 degrees off vertical), clear of both faces, balloons >= 34px", () => {
    const s = balloonScene({ ...PHONE, profile: phoneProfile, faces: phoneFaces });
    expect(Math.abs(s.bunch.cx - s.knot.x) / (s.knot.y - s.bunch.cy)).toBeLessThanOrEqual(MAX_LEAN + 1e-9);
    for (const f of phoneFaces) expect(faceOverlap(f, s.bunch.cx, s.bunch.cy, s.bunch.rx, s.bunch.ry)).toBe(0);
    expect(s.r * 2).toBeGreaterThanOrEqual(34);
    expect(s.bunch.ry * 2).toBeGreaterThanOrEqual(45);
    expect(s.bunch.cx + s.bunch.rx).toBeLessThanOrEqual(390);
    expect(s.count).toBeGreaterThanOrEqual(MIN_COUNT);
  });

  it("phone: shrinks the bunch (down to 10) before it would lean further or touch a face", () => {
    // A big face right over the free side leaves room only for a small bunch.
    const faces = [...phoneFaces, { x: 345, y: 70, r: 70 }];
    const s = balloonScene({ ...PHONE, profile: phoneProfile, faces });
    expect(s.count).toBeLessThan(14);
    expect(s.count).toBeGreaterThanOrEqual(MIN_COUNT);
    expect(Math.abs(s.bunch.cx - s.knot.x) / (s.knot.y - s.bunch.cy)).toBeLessThanOrEqual(MAX_LEAN + 1e-9);
  });

  it("measures how far a face reaches into the bunch", () => {
    expect(faceOverlap({ x: 0, y: 0, r: 10 }, 100, 0, 20, 20)).toBe(0);
    expect(faceOverlap({ x: 75, y: 0, r: 10 }, 100, 0, 20, 20)).toBeCloseTo(5, 0);
    expect(faceOverlap({ x: 100, y: 0, r: 10 }, 100, 0, 20, 20)).toBeGreaterThan(10);
  });

  it("falls back to a bunch above the logo's box when the letters are unknown", () => {
    const s = balloonScene({ ...DESK, logo: { left: 48, top: 260, width: 374, height: 140 }, profile: null });
    expect(s.knot.y).toBeCloseTo(261.5, 0);
    expect(s.bunch.cy + s.bunch.ry).toBeLessThan(s.knot.y);
    expect(Number.isFinite(s.lean)).toBe(true);
  });
});
