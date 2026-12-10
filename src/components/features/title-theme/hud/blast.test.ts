import { describe, expect, it } from "vitest";
import { beamOrigin, sparkAt } from "./blast";
import { hudScene } from "./layout";
import { BLAST, blastPhase, createHud, createRng, fire, isCalm, stepHud, type Hud } from "./motion";
import { HUD_DEFAULTS } from "./params";

const scene = hudScene({
  width: 1425,
  height: 612,
  sectionHeight: 540,
  phone: false,
  params: HUD_DEFAULTS,
  logo: { left: 48, top: 243, width: 500, height: 88 },
  column: { left: 48, top: 243, width: 500, height: 265 },
  controls: [{ left: 48, top: 554, width: 85, height: 32, label: "TRAILER" }],
  suitLeft: 916,
  pictureBottom: 540,
});
const DT = 1 / 60;

function run(h: Hud, from: number, ms: number, pointer: Parameters<typeof stepHud>[4]["pointer"] = null): number {
  const rng = createRng(1);
  let t = from;
  for (let k = 0; k < Math.round(ms / (DT * 1000)); k++) {
    t += DT * 1000;
    stepHud(h, DT, t, scene, { pointer, touch: null }, rng, 10);
  }
  return t;
}

describe("blastPhase", () => {
  it("charges, fires the beam, hits at 210 ms and is over by 620 ms", () => {
    expect(blastPhase(75).charge).toBeCloseTo(0.5, 2);
    expect(blastPhase(150).head).toBe(0);
    expect(blastPhase(BLAST.hit).head).toBe(1);
    expect(blastPhase(BLAST.hit - 1).impact).toBe(0);
    expect(blastPhase(BLAST.hit + 1).impact).toBeGreaterThan(0);
    expect(blastPhase(BLAST.beamEnd).tail).toBe(1);
    expect(blastPhase(BLAST.end)).toEqual({ charge: 0, head: 1, tail: 1, impact: 0 });
  });
});

describe("fire", () => {
  it("pings when not locked on, blasts at the lock when locked on", () => {
    const h = createHud(scene, 0, createRng(7), 10);
    let t = run(h, 0, 1000);
    expect(fire(h, t, null, 1)).toBe("ping");
    const pointer = { x: 300, y: 150, movedAt: t, ctrl: null, ctrlAt: t };
    t = run(h, t, 900, pointer);
    expect(fire(h, t, null, 2)).toBe("blast");
    expect(h.blast).toMatchObject({ x: 300, y: 150 });
    // One at a time.
    expect(fire(h, t + 100, null, 3)).toBeNull();
    expect(isCalm(h, t)).toBe(false);
    run(h, t, BLAST.end + 40, pointer);
    expect(h.blast).toBeNull();
  });

  it("blasts the framed control's centre, and a tap blasts where it touched", () => {
    const h = createHud(scene, 0, createRng(7), 10);
    let t = run(h, 0, 1000);
    const ctrl = scene.controls[0];
    t = run(h, t, 600, { x: 90, y: 570, movedAt: t, ctrl, ctrlAt: t });
    expect(fire(h, t, null, 4)).toBe("blast");
    expect(h.blast).toMatchObject({ x: ctrl.left + ctrl.width / 2, y: ctrl.top + ctrl.height / 2 });
    t = run(h, t, BLAST.end + 40);
    expect(fire(h, t, { x: 500, y: 200 }, 5)).toBe("blast");
    expect(h.blast).toMatchObject({ x: 500, y: 200 });
  });

  it("does nothing while booting", () => {
    const h = createHud(scene, 0, createRng(7), 10);
    expect(fire(h, 10, { x: 1, y: 1 }, 1)).toBeNull();
  });
});

describe("drawing helpers", () => {
  it("the beam comes from off the hero's right edge", () => {
    expect(beamOrigin(scene, { at: 0, x: 300, y: 150, seed: 1 }).x).toBeGreaterThan(scene.width);
  });
  it("sparks are seeded, start at the target and fly out", () => {
    expect(sparkAt(9, 3, 0.1, 40)).toEqual(sparkAt(9, 3, 0.1, 40));
    const p0 = sparkAt(9, 3, 0, 40);
    expect(Math.hypot(p0.x, p0.y)).toBe(0);
    const p = sparkAt(9, 3, 0.15, 40);
    expect(Math.hypot(p.x, p.y)).toBeGreaterThan(10);
  });
});
