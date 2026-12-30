import { besideLogo, clamp, clearOf, createGlProp, createRng, faceKeepOut, measureBackdrop, normalize3, randomSeed, relRect, rotation, runProp, sizeCanvas, sizeGlCanvas, stepPendulum, styleWriter, type GlProp, type Point, type Rect, type Spring } from "../kit";
import { createMotes, paintBeam, paintFlare, paintMotes } from "./beam";
import { createBurst, drawBurst, paintPuff, type Burst } from "./debris";
import { createDusk } from "./dusk";
import { createFall, letGo, stepFall } from "./fall";
import { HALF, LANTERN_FRAGMENT, LENS, PIPE } from "./lantern.glsl";
import { aimAt, createLantern, onScreen, PARKED, REST, stepLantern, switchOn, type Aim } from "./motion";
import type { StudioLightParams } from "./params";
import { createRain, paintRain, sheltersOf, stepRain, type Shelter } from "./rain";
import { paintTag, TAG } from "./tag";

interface Scene {
  /** The tilt bolt, layer px. */
  x: number;
  y: number;
  /** px per shader unit. */
  unit: number;
  phone: boolean;
  height: number;
  /** Where it smashes; on a phone that is out of sight, behind the title from `hide` down. */
  floor: number;
  /** How far to the right it lands: past the end of the tagline. */
  aside: number;
  hide: number | null;
  /** The smash's canvas: clear of every line of text. */
  burst: Rect;
  shelters: Shelter[];
  /** Where it looks when nobody plays with it: at the man on the stairs. */
  rest: Aim;
}
export interface StudioLightParts {
  layer: HTMLElement;
  rig: HTMLElement;
  pipe: HTMLElement;
  load: HTMLElement;
  body: HTMLCanvasElement;
  tag: HTMLCanvasElement;
  beam: HTMLCanvasElement;
  flare: HTMLCanvasElement;
  motes: HTMLCanvasElement;
  burst: HTMLCanvasElement;
  rain: HTMLCanvasElement;
  params: StudioLightParams;
}
/** The lantern from its clamp to the lower shutter, in units; and its width. */
const TALL = 1.55;
const WIDE = 1.5;
const UNDER = 0.66;
/** The studio floor, px above the hero's lower edge. */
const FLOOR = 34;
/** The wreck looks at the floor. */
const DOWN: Aim = { yaw: -0.95, tilt: 0.12 };
/** Truman on the stairs, shares of the picture: his head (it does not rain on it), and all of him (the lantern never hangs in front of him). */
const FACE = { u: 0.365, v: 0.385, r: 0.032 };
const MAN = { left: 0.31, top: 0.33, right: 0.42, bottom: 0.87 };
/** The open painted sky between him and the stairs: there it hangs where he stands right beside the title. */
const SKY = { u: 0.54, v: 0.27, share: 0.3 };
/** The text of the hero the rain and the glass keep off. */
const TEXT = "blockquote, [data-testid='ratings-bar'], [data-testid='hero-logo'] ~ * a, [data-testid='hero-logo'] ~ * button";

export function runStudioLight({ layer, rig, pipe, load, body, tag, beam, flare, motes, burst, rain, params }: StudioLightParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const lamp = createLantern();
    const dusk = createDusk();
    const dust = createMotes(rng, 150);
    const moveRig = styleWriter(rig, "transform");
    const moveBeam = styleWriter(beam, "transform");
    const showBeam = styleWriter(beam, "opacity");
    const moveFlare = styleWriter(flare, "transform");
    const showFlare = styleWriter(flare, "opacity");
    const movePipe = styleWriter(pipe, "transform");
    const moveLoad = styleWriter(load, "transform");
    const showLoad = styleWriter(load, "opacity");
    const moveTag = styleWriter(tag, "transform");
    const moveRain = styleWriter(rain, "transform");
    const fall = createFall();
    const shower = createRain(90);
    const card: Spring = { x: 0, v: 0 };
    let cardAt = 0;
    /** It has shone; the next click is its last. */
    let spent = false;
    let bits: Burst | null = null;
    let sparksOn: CanvasRenderingContext2D | null = null;
    let wet: CanvasRenderingContext2D | null = null;
    let puff: HTMLCanvasElement | null = null;
    let under: Point | null = null;
    let raining = false;
    let tagScale = 1;
    let gl: GlProp | null = null;
    let air: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let clock = 0;
    let seen = 0;
    let aim: Aim | null = null;
    let dustClear = true;

    const tagAt = (s: Scene) => s.x + (s.rest.yaw > 0 ? -0.6 : 0.6) * Math.cos(lamp.yaw.x) * s.unit;
    const reach = (s: Scene) => s.unit * (s.phone ? 2.6 : 4.4);
    const boxOf = (s: Scene): Rect => ({ left: s.x - (WIDE / 2) * s.unit, top: s.y - (TALL - UNDER) * s.unit, width: WIDE * s.unit, height: TALL * s.unit });
    const draw = (fine: boolean) => {
      const q = (v: number, n: number) => Math.round(v * n) / n;
      const at = { yaw: q(lamp.yaw.x, 220), tilt: q(lamp.tilt.x, 220), door: q(lamp.door.x, 80), power: q(lamp.power, 40), broken: fall.phase === "wreck" ? 1 : 0 };
      const key = `${Object.values(at).join("|")}|${fine}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uRot: rotation(at.yaw, 0.03), uTilt: at.tilt, uDoor: at.door, uLamp: at.power, uBroken: at.broken, uFine: fine ? 1 : 0 });
    };
    const put = (s: Scene, dt: number, fine: boolean) => {
      draw(fine);
      const up = s.y + 1.5 * s.unit;
      moveRig(`translateY(${(-fall.lift * up).toFixed(1)}px) rotate(${lamp.swing.x.toFixed(4)}rad)`);
      movePipe(`translateY(${(-fall.pipe * up).toFixed(1)}px)`);
      moveLoad(`translate(${(fall.aside * s.aside).toFixed(1)}px,${fall.y.toFixed(1)}px) rotate(${fall.roll.x.toFixed(4)}rad)`);
      showLoad(fall.show.toFixed(2));
      // The tag hangs from the end of the yoke's bolt, away from the shutters, and swings when that moves.
      const at = tagAt(s);
      if (dt > 0) stepPendulum(card, dt, 26, 1500, 2.2, ((cardAt - at) / dt) * 0.12);
      cardAt = at;
      moveTag(`translate3d(${(at - tag.width / 2 / tagScale).toFixed(1)}px,${(s.y - 0.02 * s.unit).toFixed(1)}px,0) rotate(${(card.x - fall.roll.x - lamp.swing.x).toFixed(3)}rad)`);
      const look = onScreen(lamp.yaw.x, lamp.tilt.x);
      const lens: Point = { x: s.x + look.x * LENS * s.unit, y: s.y + look.y * LENS * s.unit };
      const r = reach(s) * (0.35 + 0.65 * look.length);
      moveBeam(`translate3d(${lens.x.toFixed(1)}px,${(lens.y - reach(s) * 0.3).toFixed(1)}px,0) rotate(${look.angle.toFixed(4)}rad) scaleX(${(r / reach(s)).toFixed(3)})`);
      showBeam((lamp.power * 0.9).toFixed(3));
      moveFlare(`translate3d(${(lens.x - s.unit * 1.1).toFixed(1)}px,${(lens.y - s.unit * 1.1).toFixed(1)}px,0)`);
      // Brightest when it looks at you.
      showFlare((lamp.power * (0.95 - 0.55 * look.length)).toFixed(3));
      if (!air) return;
      const side = reach(s) * 2;
      if (lamp.power > 0.02) {
        paintMotes(air, dust, side, side * 0.75, dt, clock, { x: lens.x - s.x + side * 0.7, y: lens.y - s.y + side * 0.25 }, look.angle, r, lamp.power);
        dustClear = false;
      } else if (!dustClear) {
        air.clearRect(0, 0, side, side);
        dustClear = true;
      }
    };

    const wideRain = (s: Scene) => (s.phone ? 150 : 300);
    const weather = (s: Scene, dt: number) => {
      const lampTop: Shelter = { from: s.x - 0.55 * s.unit, to: s.x + 0.55 * s.unit, y: s.y - 0.62 * s.unit };
      const before = raining;
      raining = stepRain(shower, dt, under, s.phone ? 22 : 34, s.height, fall.phase === "hang" ? [...s.shelters, lampTop] : s.shelters, rng);
      if (!wet || (!raining && !before)) return;
      const left = shower.column.x - wideRain(s) / 2;
      moveRain(`translate3d(${left.toFixed(1)}px,0,0)`);
      paintRain(wet, shower, left, wideRain(s), s.height);
    };
    const smash = (s: Scene, dt: number) => {
      if (!bits || !sparksOn) return;
      puff ??= paintPuff();
      if (!drawBurst(sparksOn, bits, puff, s.burst.width, s.burst.height, dt)) bits = null;
    };
    const tumble = (s: Scene, dt: number) => {
      const event = stepFall(fall, dt, s.floor - s.y);
      if (event === "snap") {
        card.v += 16;
        if (s.hide !== null) rig.style.clipPath = `polygon(-2000px -2000px, 4000px -2000px, 4000px ${s.hide}px, -2000px ${s.hide}px)`;
      } else if (event === "smash") {
        bits = createBurst(rng, s.x + s.aside - s.burst.left, s.burst.height - (s.phone ? 0 : FLOOR), s.unit, s.phone ? 1.15 : 1, s.phone ? 0.2 : 1);
        card.v -= 9;
      } else if (event === "notch") lamp.swing.v += (rng() - 0.35) * 0.05;
      if (fall.phase === "winch" && fall.lift > 0.99) {
        // The next one, straight from the store.
        Object.assign(lamp, createLantern(api.scene()?.rest));
        lamp.door.x = PARKED;
        rig.style.clipPath = "";
        spent = false;
      }
    };

    return {
      id: "studio-light",
      place: (ledge, section, origin) => {
        const at = besideLogo(ledge, { aspect: WIDE / TALL, share: 0.29 * params.size, phonePx: 84 * params.size, gap: 0.16, lift: 0.12 });
        const picture = measureBackdrop(section, origin);
        const p = (u: number, v: number): Point => (picture ? { x: picture.rect.left + u * picture.rect.width, y: picture.rect.top + v * picture.rect.height } : { x: ledge.width, y: ledge.height * v });
        const [a, z] = [p(MAN.left, MAN.top), p(MAN.right, MAN.bottom)];
        const inFront = !ledge.phone && picture !== null && !clearOf(at.rect, [{ left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y }]);
        const unit = (inFront ? ledge.height * SKY.share : at.rect.height) / TALL;
        // Phones: over the short first line of the title, its pipe clear of the picture's faces.
        const phone = ledge.phone && ledge.ink !== null;
        const sky = p(SKY.u, SKY.v);
        const x = inFront ? sky.x : phone && ledge.ink ? ledge.ink.left + ledge.ink.width * 0.6 : at.rect.left + at.rect.width / 2;
        const y = inFront ? sky.y : phone ? at.floor - UNDER * unit - 15 : at.rect.top + (TALL - UNDER) * unit;
        const him = p(0.37, 0.5);
        const to = picture ? aimAt(him.x - x, him.y - y, unit * 1.5) : REST;
        const rest: Aim = { yaw: Math.sign(to.yaw || -1) * clamp(Math.abs(to.yaw), 0.5, 0.86), tilt: clamp(to.tilt, 0.2, 0.46) };
        const text = Array.from(section.querySelectorAll(TEXT)).map((el) => relRect(el.getBoundingClientRect(), origin));
        const lines = text.filter((r) => r.width > 0 && r.height > 0);
        dusk.place(ledge.phone ? null : picture, ledge.width, lines.reduce((r, l) => Math.max(r, l.left + l.width), 0));
        const face = picture && faceKeepOut(picture, FACE.u, FACE.v, FACE.r, ledge.width);
        const shelters = sheltersOf(ledge, face ? [...lines, { left: face.x - face.r, top: face.y - face.r, width: face.r * 2, height: face.r * 2 }] : lines).map((s) => ({ from: Math.round(s.from), to: Math.round(s.to), y: Math.round(s.y) }));
        // It smashes on the studio floor under the text's last line; on a phone behind the title.
        const hide = phone ? Math.round(at.floor) : null;
        const ground = hide ?? ledge.height - FLOOR;
        const clear = lines.filter((r) => r.left < x && r.left + r.width > x && r.top > y).reduce((b, r) => Math.max(b, r.top + r.height + 6), 0);
        const beside = lines.filter((r) => r.left + r.width < x && r.top + r.height > ground - 1.3 * unit).reduce((l, r) => Math.max(l, r.left + r.width + 8), 0);
        const aside = hide === null ? 0.78 * unit : 0;
        const left = Math.max(0, beside, x + aside - 2.2 * unit);
        const top = hide === null ? Math.max(clear, ground - 1.5 * unit) : ground - 1.7 * unit;
        const burst = { left, top, width: Math.min(ledge.width, x + aside + 2.6 * unit) - left, height: (hide ?? ledge.height) - top };
        return { x, y, unit, phone: ledge.phone, height: ledge.height, floor: hide === null ? ground - 0.46 * unit : ground + 0.9 * unit, aside, hide, burst, shelters, rest };
      },
      paint: (s, dpr) => {
        const side = HALF * 2 * s.unit;
        rig.style.transformOrigin = `${s.x}px -20px`;
        sizeGlCanvas(body, side, side, Math.max(dpr, 1.25));
        body.style.left = `${s.x - side / 2}px`;
        body.style.top = `${s.y - side / 2}px`;
        gl ??= createGlProp(body, LANTERN_FRAGMENT, {
          uZoom: 1 / HALF,
          uKeyDir: normalize3([0.62, 0.62, 0.48]), // the set's sun, right and above: it throws his shadow to the left
          uKey: [1.12, 1.08, 1.04],
          uFill: [0.13, 0.15, 0.21], // the painted sky all round it
          uRim: [0.34, 0.42, 0.62],
        });
        const wide = 0.104 * s.unit;
        pipe.style.left = `${s.x - wide / 2}px`;
        pipe.style.width = `${wide}px`;
        pipe.style.height = `${s.y - (PIPE + 0.3) * s.unit + 20}px`;
        const long = reach(s);
        const light = sizeCanvas(beam, long, long * 0.6, 1);
        if (light) paintBeam(light.ctx, long, long * 0.6);
        beam.style.transformOrigin = `0 ${long * 0.3}px`;
        const bloom = sizeCanvas(flare, s.unit * 2.2, s.unit * 2.2, 1);
        if (bloom) paintFlare(bloom.ctx, s.unit * 2.2);
        air = sizeCanvas(motes, long * 2, long * 1.5, Math.min(dpr, 1.5))?.ctx ?? null;
        motes.style.left = `${s.x - long * 1.4}px`;
        motes.style.top = `${s.y - long * 0.5}px`;
        load.style.transformOrigin = `${s.x}px ${s.y}px`;
        const card = Math.max(34, 0.46 * s.unit);
        const paper = sizeCanvas(tag, card, card * (TAG.tall + TAG.string) + 2, Math.max(dpr, 1.5));
        if (paper) paintTag(paper.ctx, card);
        tagScale = tag.width / card;
        cardAt = tagAt(s);
        sparksOn = sizeCanvas(burst, s.burst.width, s.burst.height, Math.min(dpr, 1.5))?.ctx ?? null;
        burst.style.left = `${s.burst.left}px`;
        burst.style.top = `${s.burst.top}px`;
        wet = sizeCanvas(rain, wideRain(s), s.height, Math.min(dpr, 1.5))?.ctx ?? null;
        drawn = "";
        put(s, 0, true);
      },
      still: (s) => {
        Object.assign(lamp, { lit: 2, power: 0.85 });
        lamp.door.x = 1;
        clock = 1;
        put(s, 0, true);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (gl?.lost) {
          layer.style.display = "none";
          return false;
        }
        clock += dt;
        if (aim && now - seen > (lamp.lit === null ? 2600 : 4200)) aim = null;
        const hanging = fall.phase === "hang";
        const wasLit = lamp.lit !== null;
        const turning = stepLantern(lamp, dt, fall.phase === "wreck" || fall.phase === "fall" ? DOWN : hanging ? aim : null, params.hold, s.y + 20, s.rest);
        if (wasLit && lamp.lit === null) spent = true;
        tumble(s, dt);
        weather(s, dt);
        smash(s, dt);
        const swinging = Math.abs(card.x) > 0.01 || Math.abs(card.v) > 0.05;
        put(s, dt, !turning && hanging);
        const moving = turning || !hanging || raining || bits !== null || swinging;
        if (!moving && aim) api.wakeIn(Math.max(50, 2650 - (now - seen)));
        return moving;
      },
      box: () => {
        const s = api.scene();
        return s && boxOf(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || p.y < 0 || p.y > s.height) return false;
        under = { x: p.x, y: p.y };
        shower.dry = 0;
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        // Dark, it notices only what comes close; lit, it follows you across the stage.
        if (Math.hypot(dx, dy) > s.unit * (lamp.lit === null ? 2.4 : 7)) return;
        aim = aimAt(dx, dy, s.unit * 1.5);
        seen = performance.now();
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || y < 0 || y > s.height) return false;
        // On a phone the shower comes to the last tap.
        under = { x, y };
        shower.dry = 0;
        const b = boxOf(s);
        if (x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 12 || y > b.top + b.height + 12) return true;
        if (fall.phase !== "hang") return true;
        return spent ? letGo(fall) : switchOn(lamp);
      },
      onScroll: (dy) => {
        lamp.swing.v += Math.max(-0.05, Math.min(0.05, dy * 0.0006));
      },
      force: {
        lit: () => {
          Object.assign(lamp, { lit: 2 });
          api.wake();
        },
        drop: () => {
          letGo(fall);
          api.wake();
        },
      },
      dispose: () => {
        dusk.remove();
        gl?.dispose();
      },
    };
  });
}
