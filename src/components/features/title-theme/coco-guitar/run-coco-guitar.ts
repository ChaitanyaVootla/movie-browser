import { backdropPoint, clamp, clearOf, createGlProp, createRng, faceCircles, ledgeLevel, measureBackdrop, normalize3, randomSeed, relRect, rotation, runProp, sizeCanvas, sizeGlCanvas, springAtRest, standClear, stepSpring, styleWriter, type FaceSpot, type GlProp, type Point, type Rect, type Spring } from "../kit";
import { createDusk } from "../studio-light/dusk";
import { FOOT, GUITAR_FRAGMENT, HALF_H, HALF_W, HEAD, HOLE_Y } from "./guitar.glsl";
import type { CocoGuitarParams } from "./params";
import { drawPetals, lift, paintGlow, paintPetals, scatter, stepPetals, type Petal } from "./petals";
import { crossed, layStrings, paintStrings, project, stepStrings, strum, type Str } from "./strings";

interface Scene {
  body: Rect;
  floor: number;
  /** px per shader unit. */
  unit: number;
  width: number;
  phone: boolean;
  /** It stands on the bridge in the picture, not by the letters. */
  bridge?: boolean;
}
export interface CocoGuitarParts {
  layer: HTMLElement;
  /** Wood, light in the hole and strings move as one. */
  body: HTMLElement;
  wood: HTMLCanvasElement;
  hole: HTMLElement;
  strings: HTMLCanvasElement;
  petals: HTMLCanvasElement;
  params: CocoGuitarParams;
}
const TALL = HEAD - FOOT;
const CAM = 5;
/** It leans its head toward the title. */
const LEAN = 0.2;
/** Turned to the title, so its side faces the picture and the lacquer does not mirror the lamp. */
const POSE = rotation(-0.3, -0.05, LEAN);
/** Room for the lean on both sides, in units. */
const PAD = 0.34;
const WIDE = 0.84 + TALL * Math.sin(LEAN);
/** Its foot on the bridge of marigolds, shares of the picture: left of the players, or (where the title covers that) right of them. */
const SPOTS = [
  { u: 0.215, v: 0.85 },
  { u: 0.86, v: 0.86 },
] as const;
/** Nearer to us than Miguel's: a little taller. Share of the hero's height. */
const NEAR = 0.5;
/** Hector, Miguel and Dante in the still. */
const FACES: readonly FaceSpot[] = [
  [0.48, 0.27, 0.06],
  [0.535, 0.42, 0.05],
  [0.46, 0.68, 0.05],
];
const TEXT = "h1, h2, p, a, button, blockquote";

export function runCocoGuitar({ layer, body, wood, hole, strings, petals, params }: CocoGuitarParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const shake: Spring = { x: 0, v: 0 };
    const dusk = createDusk(0.72);
    const turn = styleWriter(body, "transform");
    const light = styleWriter(hole, "opacity");
    let gl: GlProp | null = null;
    let six: Str[] = [];
    let lines: CanvasRenderingContext2D | null = null;
    let ground: CanvasRenderingContext2D | null = null;
    let fallen: Petal[] = [];
    let sprite: HTMLCanvasElement | null = null;
    let glow: HTMLCanvasElement | null = null;
    let before: Point | null = null;
    /** 0..1, the light in the sound hole; a strum sets where it goes. */
    let warmth = 0;
    let playing = 0;
    /** Canvases in layer px. */
    let at: Point = { x: 0, y: 0 };
    let field = { left: 0, top: 0, w: 0, h: 0 };

    const canvasSize = (s: Scene) => ({ w: (HALF_W + PAD) * 2 * s.unit, h: HALF_H * 2 * s.unit });
    const paintLines = (s: Scene) => {
      if (!lines) return;
      const { w, h } = canvasSize(s);
      lines.clearRect(0, 0, w, h);
      paintStrings(lines, six, clamp(s.unit / 92, 0.6, 1.4));
    };
    const paintGround = () => {
      if (!ground || !sprite || !glow) return;
      ground.clearRect(0, 0, field.w, field.h);
      ground.save();
      ground.translate(-field.left, -field.top);
      const s = api.scene();
      if (s?.bridge) {
        // It has sunk in a little: its own shade on the petals.
        ground.save();
        ground.translate(foot(s), s.floor + s.unit * 0.02);
        ground.scale(1, 0.16);
        const shade = ground.createRadialGradient(0, 0, 0, 0, 0, s.unit * 0.62);
        shade.addColorStop(0, "rgba(52,12,4,0.78)");
        shade.addColorStop(0.5, "rgba(52,12,4,0.5)");
        shade.addColorStop(1, "rgba(52,12,4,0)");
        ground.fillStyle = shade;
        ground.fillRect(-s.unit, -s.unit, s.unit * 2, s.unit * 2);
        ground.restore();
      }
      drawPetals(ground, sprite, glow, fallen);
      ground.restore();
    };
    const put = () => {
      turn(`translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) rotate(${shake.x.toFixed(4)}rad)`);
      light((warmth * 0.95).toFixed(3));
    };
    const foot = (s: Scene): number => s.body.left + s.body.width * 0.62;

    return {
      id: "coco-guitar",
      place: (ledge, section, origin) => {
        const box = standClear(ledge, { aspect: WIDE / TALL, share: 0.44 * params.size, phonePx: 96 * params.size, gap: 0.1, reach: 2.8 }, faceCircles(section, origin, FACES));
        if (!box) return null;
        const { ink, tops, phone } = ledge;
        if (phone && ink) {
          // On a phone the players stand over the right of the title: lean it on the first letter, against the dark water.
          const { width, height } = box.rect;
          const left = Math.max(10, ink.left + ink.width * 0.03);
          const floor = ledgeLevel(tops, ink, left + width * 0.35, left + width * 0.95) ?? ink.top;
          return { body: { left, top: floor - height, width, height }, floor, unit: height / TALL, width: ledge.width, phone };
        }
        const picture = measureBackdrop(section, origin);
        if (picture) {
          const words = Array.from(section.querySelectorAll(TEXT), (el) => relRect(el.getBoundingClientRect(), origin)).filter((r) => r.width > 0 && r.left < ledge.width * 0.6);
          if (ink) words.push(ink);
          dusk.place(phone ? null : picture, ledge.width, words.reduce((r, w) => Math.max(r, w.left + w.width), 0));
          const full = clamp(ledge.height * NEAR * params.size, 180, 330);
          for (const [{ u, v }, k] of [[SPOTS[0], 1], [SPOTS[1], 1], [SPOTS[1], 0.8]] as const) {
            const height = full * k;
            const width = (height * WIDE) / TALL;
            const { x, y } = backdropPoint(picture, u, v);
            const body = { left: x - width * 0.62, top: y - height, width, height };
            if (body.left > 10 && body.left + width < ledge.width - 10 && clearOf(body, words)) return { body, floor: y, unit: height / TALL, width: ledge.width, phone, bridge: true };
          }
        }
        return { body: box.rect, floor: box.floor, unit: box.rect.height / TALL, width: ledge.width, phone: ledge.phone };
      },
      paint: (s, dpr) => {
        const { w, h } = canvasSize(s);
        sizeGlCanvas(wood, w, h, Math.max(dpr, 1.5));
        gl ??= createGlProp(wood, GUITAR_FRAGMENT, {
          uRot: POSE,
          uCam: CAM,
          uZoom: 1 / (HALF_W + PAD),
          uKeyDir: normalize3([0.34, 0.56, 0.75]), // the light on the players' faces, front and above; the petals' light is in the material
          uKey: [1.1, 1.06, 1.08],
          uFill: [0.1, 0.085, 0.2],
          uRim: [0.3, 0.2, 0.58], // the city's night
          uExposure: 1,
        });
        gl?.draw({ uFine: 1 });
        const middle: Point = { x: w / 2, y: h / 2 };
        at = { x: s.body.left + s.body.width / 2 - w / 2, y: s.floor - h / 2 + FOOT * s.unit * Math.cos(LEAN) };
        body.style.transformOrigin = `${middle.x + 0.24 * s.unit}px ${middle.y - FOOT * s.unit}px`;
        six = layStrings(POSE, CAM, s.unit, middle);
        const mouth = project([0, HOLE_Y, 0.08], POSE, CAM, s.unit, middle);
        const r = 0.23 * s.unit;
        Object.assign(hole.style, { left: `${mouth.x - r}px`, top: `${mouth.y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });
        lines = sizeCanvas(strings, w, h, Math.max(dpr, 1.5))?.ctx ?? null;
        paintLines(s);
        sprite ??= paintPetals();
        glow ??= paintGlow(48, "rgba(255,196,92,0.7)", "rgba(255,132,20,A)");
        const size = clamp(s.unit * 0.12, 6, 13);
        fallen = scatter(createRng(354912), Math.round(params.petals * (s.phone ? 0.5 : s.bridge ? 2.1 : 1)), foot(s), s.floor, s.body.width * (s.phone ? 0.34 : s.bridge ? 0.5 : 0.42), s.bridge ? size * 1.25 : size);
        const top = Math.max(0, s.body.top - s.unit * 0.3);
        field = { left: Math.max(0, s.body.left - s.unit * 1.2), top, w: 0, h: s.floor + size * 2 - top };
        // On a phone the dog's face is next to it.
        field.w = Math.min(s.width, s.body.left + s.body.width + s.unit * (s.phone ? 0.3 : 1.2)) - field.left;
        ground = sizeCanvas(petals, field.w, field.h, Math.min(dpr, 1.5))?.ctx ?? null;
        petals.style.left = `${field.left}px`;
        petals.style.top = `${field.top}px`;
        paintGround();
        put();
      },
      still: () => {
        warmth = 0.35;
        put();
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (gl?.lost) {
          layer.style.display = "none";
          return false;
        }
        const ringing = stepStrings(six, dt);
        playing = Math.max(0, playing - dt);
        const warm = playing > 0 ? 1 : 0;
        warmth += (warm - warmth) * (1 - Math.exp(-dt * (warm ? 5 : 1.3)));
        if (!warm && warmth < 0.004) warmth = 0;
        stepSpring(shake, 0, dt, 5.5, 0.14);
        const rocking = !springAtRest(shake, 0, 0.0004);
        if (!rocking) Object.assign(shake, { x: 0, v: 0 });
        const had = fallen.some((p) => p.flying || p.glow > 0);
        const flying = had && stepPetals(fallen, dt, s.unit, { left: field.left + 12, right: field.left + field.w - 12 });
        if (ringing || rocking) paintLines(s);
        if (had) paintGround();
        put();
        if (ringing || rocking || flying || warmth > 0) return true;
        paintLines(s);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      clickAt: () => {
        const s = api.scene();
        return s && { x: at.x + six[2].a.x * 0.6 + six[2].b.x * 0.4, y: at.y + six[2].a.y * 0.6 + six[2].b.y * 0.4 };
      },
      onPointer: (p) => {
        const s = api.scene();
        const here: Point = { x: p.x - at.x, y: p.y - at.y };
        const from = before;
        before = here;
        // A jump across half the hero is not a pluck.
        if (!s || !from || Math.hypot(here.x - from.x, here.y - from.y) > s.unit * 1.6) return false;
        const n = crossed(six, from, here, clamp(0.35 + Math.hypot(p.vx, p.vy) / 1500, 0.4, 0.9));
        if (n === 0) return false;
        shake.v += 0.012 * n * Math.sign(here.x - from.x);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 8 || x > b.left + b.width + 8 || y < b.top - 8 || y > s.floor + 10) return false;
        strum(six);
        lift(fallen, rng, foot(s), s.unit);
        shake.v += 0.16;
        playing = 1.5;
        return true;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 6) return false;
        // It is knocked: the low strings hum.
        six[0].amp = Math.max(six[0].amp, 0.3);
        six[1].amp = Math.max(six[1].amp, 0.22);
        shake.v += clamp(dy * 0.0009, -0.05, 0.05);
      },
      dispose: () => {
        dusk.remove();
        gl?.dispose();
      },
    };
  });
}
