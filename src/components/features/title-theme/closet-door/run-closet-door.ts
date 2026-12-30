import { besideLogo, clamp, createGlProp, createRng, ledgeLevel, normalize3, randomSeed, rotation, measureBackdrop, runProp, sizeCanvas, sizeGlCanvas, stepPendulum, styleWriter, type GlProp, type Rect, type Spring } from "../kit";
import { hangFrom, type Hall } from "./hall";
import { DOOR_FRAGMENT, EYE, FLOOR, HALF_H, HALF_W, LAMP_Y, SIDE, TOP } from "./door.glsl";
import { createDoor, knock, peepFor, rideAt, stepDoor, WIDE } from "./motion";
import type { ClosetDoorParams } from "./params";
import { BEAM, CAR, paintCar, paintChain, paintRail } from "./rail";
import { paintSpecks, paintSpill, puff, stepSpecks, type Speck } from "./spill";

interface Scene {
  /** The door in its frame, at rest. */
  body: Rect;
  /** px per shader unit. */
  unit: number;
  /** Top of the rail. */
  rail: number;
  /** How far it is winched up to clear the title, px. */
  up: number;
  /** How far left it rides to be gone, px (negative: it leaves to the right). */
  away: number;
  width: number;
  phone: boolean;
}
export interface ClosetDoorParts {
  layer: HTMLElement;
  /** The light on the floor: painted once, faded and stretched. */
  spill: HTMLCanvasElement;
  rail: HTMLCanvasElement;
  /** The hoist on the rail. */
  car: HTMLCanvasElement;
  /** Everything under the rail: along it, the slow sway, then the winch and the swing. */
  hoist: HTMLElement;
  ride: HTMLElement;
  sway: HTMLElement;
  lift: HTMLElement;
  chain: HTMLCanvasElement;
  door: HTMLCanvasElement;
  lamp: HTMLElement;
  dust: HTMLCanvasElement;
  params: ClosetDoorParams;
}
const TALL = TOP - FLOOR;
/** Lamp and clamp above the frame. */
const RIG = EYE - TOP;
/** It hangs this far off the title's baseline, px. */
const CLEAR = 8;

export function runClosetDoor(parts: ClosetDoorParts): () => void {
  const { layer, spill, rail, car, hoist, ride, sway, lift, chain, door, lamp, dust, params } = parts;
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const state = createDoor();
    const swing: Spring = { x: 0, v: 0 };
    const specks: Speck[] = [];
    const showSpill = styleWriter(spill, "opacity");
    const turnSpill = styleWriter(spill, "transform");
    const moveCar = styleWriter(car, "transform");
    const moveRide = styleWriter(ride, "transform");
    const moveLift = styleWriter(lift, "transform");
    const showLamp = styleWriter(lamp, "opacity");
    let gl: GlProp | null = null;
    let air: CanvasRenderingContext2D | null = null;
    /** The dust canvas in layer px. */
    let area = { left: 0, top: 0, w: 0, h: 0 };
    let drawn = "";
    let clean = true;
    let seen = 0;
    /** The hoist's place and speed along the rail, for the swing. */
    let track = { x: 0, v: 0 };

    const middle = (s: Scene) => s.body.left + s.body.width / 2;
    const floorOf = (s: Scene) => s.body.top + s.body.height;
    const draw = (fine: boolean) => {
      const q = (v: number, n: number) => Math.round(v * n) / n;
      const at = [q(state.open.x, 260), q(state.knob.x, 40), q(state.light, 60), q(state.lamp, 30)];
      const key = `${at.join("|")}|${fine}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uOpen: at[0], uKnob: at[1], uLight: at[2], uLamp: at[3], uFine: fine ? 1 : 0 });
    };
    const put = (s: Scene, fine: boolean) => {
      draw(fine);
      const k = clamp(state.open.x / WIDE, 0, 1);
      const { up } = rideAt(state.show);
      showSpill((0.8 * Math.min(1, k * 2.4) * state.light).toFixed(3));
      turnSpill(`scaleX(${(0.4 + 0.6 * k).toFixed(3)})`);
      showLamp((state.lamp * 0.8).toFixed(3));
      moveCar(`translate3d(${track.x.toFixed(1)}px,0,0) scale(${s.phone ? 0.68 : 1})`);
      moveRide(`translate3d(${track.x.toFixed(1)}px,0,0)`);
      moveLift(`rotate(${swing.x.toFixed(4)}rad) translateY(${(-up * s.up).toFixed(1)}px)`);
      if (!air) return;
      if (specks.length || !clean) air.clearRect(0, 0, area.w, area.h);
      clean = !specks.length;
      if (clean) return;
      air.save();
      air.translate(-area.left, -area.top);
      paintSpecks(air, specks, k);
      air.restore();
    };

    return {
      id: "closet-door",
      place: (ledge, section, origin) => {
        const at = besideLogo(ledge, { aspect: (SIDE * 2) / TALL, share: 0.37 * params.size, phonePx: 88 * params.size, gap: 0.42 });
        const { ink, tops, phone, width } = ledge;
        const top = ink?.top ?? at.rect.top;
        const y = phone ? 5 : 12;
        // Small enough that, winched up, it rides between the rail and the title.
        const room = top - 8 - (y + BEAM + CAR.h * 0.6);
        const unit = clamp(room / (TALL + RIG), (at.rect.height / TALL) * 0.8, at.rect.height / TALL);
        const [w, h] = [SIDE * 2 * unit, TALL * unit];
        const lintel = y + BEAM + CAR.h * 0.6;
        const picture = measureBackdrop(section, origin)?.rect ?? null;
        // In a narrow window Sulley stands beside the title: it hangs where the hall is empty.
        const free: Hall | null = phone || !picture ? null : hangFrom(picture, { left: at.rect.left, width: w, height: h }, top, lintel, RIG / TALL);
        if (free) return { body: free.body, unit: free.body.height / TALL, rail: y, up: 0, away: free.right ? free.body.left - width - w * 0.9 : free.body.left + free.body.width * 1.9, width, phone };
        // On a phone they fill the right: it hangs over the first letters, beside the station.
        const left = phone && ink ? ink.left + ink.width * 0.01 : at.rect.left;
        const base = (phone && ink ? (ledgeLevel(tops, ink, left, left + w) ?? top) : at.floor) - (phone ? 3 : CLEAR);
        return { body: { left, top: base - h, width: w, height: h }, unit, rail: y, up: Math.max(0, Math.min(base - top + 8, base - h - RIG * unit - y - BEAM - 6)), away: left + w * 1.9, width, phone };
      },
      paint: (s, dpr) => {
        const [x, floor, pivot] = [middle(s), floorOf(s), s.rail + BEAM];
        const [w, h] = [HALF_W * 2 * s.unit, HALF_H * 2 * s.unit];
        const doorTop = floor + FLOOR * s.unit - h / 2;
        // All of it is laid out from the point where the chain leaves the hoist.
        hoist.style.top = `${pivot}px`;
        ride.style.left = `${x}px`;
        for (const el of [sway, lift]) el.style.transformOrigin = "0 0";
        sizeGlCanvas(door, w, h, Math.max(dpr, 1.25));
        Object.assign(door.style, { left: `${-w / 2}px`, top: `${doorTop - pivot}px` });
        gl ??= createGlProp(door, DOOR_FRAGMENT, {
          uRot: rotation(-0.2, 0.02),
          uZoom: 1 / HALF_W,
          uKeyDir: normalize3([-0.46, 0.7, 0.55]), // the hall's lamps, over our left shoulder
          uKey: [0.68, 0.74, 0.8],
          uFill: [0.045, 0.075, 0.15],
          uRim: [0.08, 0.15, 0.32],
          uShadow: 0,
        });
        const eye = floor + (FLOOR - EYE) * s.unit;
        const links = sizeCanvas(chain, 12, eye + s.up - pivot + 6, Math.min(dpr * 1.25, 2.5));
        if (links) paintChain(links.ctx, 12, eye + s.up - pivot + 6);
        Object.assign(chain.style, { left: "-6px", top: "0px" });
        const r = 0.62 * s.unit;
        Object.assign(lamp.style, { left: `${-r}px`, top: `${floor + (FLOOR - LAMP_Y) * s.unit - pivot - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });

        // Where it leaves to the right the rail runs on to the edge.
        const end = s.away < 0 ? s.width : Math.min(s.width, s.body.left + s.body.width * (s.phone ? 2.1 : 2.9));
        const beam = sizeCanvas(rail, end, pivot + 2, dpr);
        if (beam) paintRail(beam.ctx, end, s.rail, s.away < 0 ? end - 1 : s.body.left + s.body.width * 1.2, end);
        const box = sizeCanvas(car, CAR.w, CAR.h, Math.min(dpr * 1.25, 2.5));
        if (box) paintCar(box.ctx);
        Object.assign(car.style, { transformOrigin: "50% 0", left: `${x - CAR.w / 2}px`, top: `${s.rail + BEAM * 0.55}px` });

        const long = s.body.width * (s.phone ? 2 : 2.7);
        const wedge = sizeCanvas(spill, long, s.body.height * (s.phone ? 0.3 : 0.44), 1);
        if (wedge) paintSpill(wedge.ctx);
        spill.style.left = `${x + s.body.width * 0.42 - long}px`;
        spill.style.top = `${floor + (s.phone ? 2 : 5)}px`;
        area = { left: s.body.left - s.body.width * 1.5, top: s.body.top - s.body.height * 0.1, w: s.body.width * 3.2, h: s.body.height * 1.35 };
        air = sizeCanvas(dust, area.w, area.h, Math.min(dpr, 1.5))?.ctx ?? null;
        dust.style.left = `${area.left}px`;
        dust.style.top = `${area.top}px`;
        drawn = "";
        put(s, true);
      },
      still: (s) => {
        state.open.x = 0.62;
        state.light = 0.9;
        state.lamp = 0.9;
        if (!specks.length) puff(specks, createRng(7), s.body.left - s.body.width * 0.1, floorOf(s), s.body.width * 0.9, s.body.height * 0.6, 26, 30);
        for (const p of specks) p.age = 0.5;
        put(s, true);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (gl?.lost) {
          layer.style.display = "none";
          return false;
        }
        if (state.peep > 0 && now - seen > 1800) state.peep = 0;
        const { moving, beat } = stepDoor(state, dt);
        const x = -rideAt(state.show).away * s.away;
        const v = dt > 0 ? (x - track.x) / dt : 0;
        const pull = dt > 0 ? clamp((v - track.v) / dt, -2600, 2600) : 0;
        track = { x, v };
        const length = s.body.top + s.body.height * 0.5 - s.rail;
        stepPendulum(swing, dt, length, 2600, 1.6, (pull * 0.45) / length);
        const swinging = Math.abs(swing.x) > 0.0008 || Math.abs(swing.v) > 0.004;
        const floor = floorOf(s);
        if (beat === "creak") puff(specks, rng, middle(s) - s.body.width * 0.2, floor - s.body.height * 0.1, s.body.width * 0.7, s.body.height * 0.75, 46, 60);
        if (beat === "slam") {
          puff(specks, rng, middle(s), floor, s.body.width * 1.1, s.body.height * 0.12, 52, 190);
          swing.v += 0.16;
        }
        stepSpecks(specks, dt, floor + s.body.height * 0.1);
        put(s, !moving);
        if (moving || swinging || specks.length) return true;
        if (state.peep > 0) api.wakeIn(Math.max(60, 1850 - (now - seen)));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s || state.show !== null) return false;
        const far = Math.hypot((p.x - middle(s)) / (s.body.width * 2.1), (p.y - s.body.top - s.body.height * 0.55) / (s.body.height * 1.05));
        const peep = far < 1 ? peepFor(1 - far) : 0;
        if (peep === 0 && state.peep === 0) return false;
        state.peep = peep;
        seen = performance.now();
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || x < s.body.left - 10 || x > s.body.left + s.body.width + 10 || y < s.body.top - RIG * s.unit || y > floorOf(s) + 10) return false;
        return knock(state);
      },
      onScroll: (dy) => {
        // The whole line shudders.
        if (Math.abs(dy) < 6 || state.show !== null) return false;
        state.knob.v += 3;
        swing.v += clamp(dy * 0.0012, -0.09, 0.09);
      },
      force: {
        lit: () => {
          state.show = 0.6;
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
