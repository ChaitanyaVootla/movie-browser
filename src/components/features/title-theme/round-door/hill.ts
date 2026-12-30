/** Owns the canvas over the still: paints stones and door once, then draws one moment of the hill. */
import { type Rect, rasterMask } from "../kit";
import { GLOW_FRAGMENT, GLOW_VERT, SMOKE_FRAGMENT, SMOKE_VERT, SPECK_FRAGMENT, SPECK_VERT } from "./air.glsl";
import { DOORWAY_FRAGMENT, DOORWAY_VERT, RING_FRAGMENT, RING_VERT } from "./doorway.glsl";
import { GROUND_FRAGMENT, SLABS } from "./ground.glsl";
import { type DoorScene, lineAt } from "./layout";
import { LEAF_FRAGMENT } from "./leaf.glsl";
import { PLANT_ROW, planting, STEPS } from "./meadow";
import { MEADOW_FRAGMENT, MEADOW_VERT } from "./meadow.glsl";
import { PIC_H, PIC_W, WIZARD } from "./outline";
import { coats, noiseBytes } from "./paint";
import { RING_BAKE } from "./ring.glsl";
import { SPECK_ROW } from "./specks";
import { createStage, FILL_VERT, type Uniforms } from "./stage";
import { COLS, ROWS } from "./wind";

export interface Moment {
  time: number;
  /** The camera's way off its place, door radii. */
  tilt: readonly [number, number];
  angle: number;
  /** The knob's turn. */
  turn: number;
  /** See uFan and uGlow in common.glsl.ts. */
  fan: readonly [number, number, number, number];
  glow: readonly [number, number];
  /** Four numbers each, see uGust and uBlow in meadow.glsl.ts. */
  gusts: Float32Array;
  blows: Float32Array;
  /** The hand's grid, or null when nothing in it has moved. */
  sheet: Float32Array | null;
  breath: number;
  bloom: number;
  rings: Float32Array;
  ringCount: number;
  specks: Float32Array;
  speckCount: number;
}

export interface Hill {
  readonly ready: boolean;
  readonly lost: boolean;
  readonly clocks: readonly (readonly [number, number])[];
  /** The grid of the hand on the hero: left, top, width, height. */
  readonly field: readonly [number, number, number, number];
  /** Also plants it, in slices; `onReady` tells when it can be drawn. */
  place: (scene: DoorScene, dpr: number) => void;
  draw: (m: Moment) => void;
  dispose: () => void;
}

const breathe = () => new Promise<void>((next) => window.setTimeout(next, 0));
/** Texture units. */
const UNIT = { sPic: 0, sMask: 1, sNoise: 2, sLine: 3, sLeaf: 4, sLeafRelief: 5, sCoats: 6, sRing: 4, sRingRelief: 5, sHand: 7 };
const BLADE = (STEPS + 1) * 2;

/** The part of the hero where blades stand before the letters. */
export function feetBox(s: DoorScene): Rect | null {
  const ink = s.ink;
  if (!ink || s.phone) return null;
  const h = ink.height;
  return { left: Math.max(0, Math.floor(ink.left - 0.12 * h)), top: Math.floor(ink.top + 0.7 * h), width: Math.ceil(ink.width + 0.24 * h), height: Math.ceil(0.44 * h) };
}

export async function createHill(canvas: HTMLCanvasElement, before: HTMLCanvasElement, phone: boolean, onPainted: () => void, onReady: () => void): Promise<Hill | null> {
  const [mw, mh] = phone ? [768, 432] : [1280, 720];
  const mask = rasterMask(mw, mh, { width: PIC_W, height: PIC_H }, [{ shapes: [WIZARD] }]);
  if (!mask) return null;
  await breathe();
  const noise = noiseBytes(256, 51);
  await breathe();
  const peg = coats();
  const stage = createStage(canvas);
  if (!stage) return null;
  const { gl } = stage;
  const ringBake = stage.pass(FILL_VERT, RING_BAKE);
  const leafBake = stage.pass(FILL_VERT, LEAF_FRAGMENT);
  const ground = stage.pass(FILL_VERT, GROUND_FRAGMENT);
  const meadow = stage.pass(MEADOW_VERT, MEADOW_FRAGMENT);
  const ring = stage.pass(RING_VERT, RING_FRAGMENT);
  const doorway = stage.pass(DOORWAY_VERT, DOORWAY_FRAGMENT);
  const glow = stage.pass(GLOW_VERT, GLOW_FRAGMENT);
  const smoke = stage.pass(SMOKE_VERT, SMOKE_FRAGMENT);
  const speck = stage.pass(SPECK_VERT, SPECK_FRAGMENT);
  const texMask = stage.bytes(mask, mw, mh);
  const texNoise = stage.bytes(noise, 256, 256, true);
  const texCoats = stage.picture(peg);
  const line = stage.line(4096);
  const hand = stage.sheet(COLS, ROWS);
  const back = stage.crowd(PLANT_ROW);
  const front = stage.crowd(PLANT_ROW);
  const feet = stage.crowd(PLANT_ROW);
  const rings = stage.crowd(SPECK_ROW);
  const specks = stage.crowd(SPECK_ROW);
  const title = before.getContext("2d");
  let stones: (WebGLTexture | null)[] = [];
  let leaves: (WebGLTexture | null)[] = [];
  let fixed: Uniforms | null = null;
  let box: Rect | null = null;
  let clocks: Hill["clocks"] = [];
  let field: Hill["field"] = [0, 0, 1, 1];
  let ratio = 1;
  let moved = true;
  let cam: readonly [number, number, number] = [0, 0, 5];
  let painted = false;
  let grown = false;
  let planted = "";
  let digging = 0;
  /** A few ms at a time; a new size starts anew and the old hill stands until it is done. */
  const dig = (s: DoorScene, dpr: number) => {
    window.clearTimeout(digging);
    const work = planting(s);
    const go = () => {
      if (stage.lost) return;
      const until = performance.now() + 6;
      let step = work.next();
      while (!step.done && performance.now() < until) step = work.next();
      if (!step.done) {
        digging = window.setTimeout(go, 0);
        return;
      }
      const made = step.value;
      back.fill(made.back);
      front.fill(made.front);
      feet.fill(made.feet);
      clocks = made.clocks;
      frameFeet(made.feet.length ? s : null, dpr);
      grown = true;
      if (painted) onReady();
    };
    go();
  };
  const frameFeet = (s: DoorScene | null, dpr: number) => {
    box = s && feetBox(s);
    if (!box) return;
    before.width = Math.round(box.width * dpr);
    before.height = Math.round(box.height * dpr);
    Object.assign(before.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  };

  stage.whenReady(() => {
    const paint = (pass: typeof leafBake, size: number) =>
      stage.bake(size, size, (part) => {
        pass.use({ uSize: [size, size], uZero: 0 });
        pass.part(part);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
    leaves = paint(leafBake, phone ? 512 : 1024);
    // The next picture in its own task: neither holds up the page.
    window.setTimeout(() => {
      if (stage.lost) return;
      stones = paint(ringBake, phone ? 512 : 1024);
      painted = true;
      onPainted();
      if (grown) onReady();
    }, 0);
  });

  return {
    get ready() {
      return painted && grown;
    },
    get lost() {
      return stage.lost;
    },
    get clocks() {
      return clocks;
    },
    get field() {
      return field;
    },
    place: (s, dpr) => {
      moved = true;
      cam = s.cam;
      ratio = dpr;
      const table = new Float32Array(8192);
      for (let i = 0; i < 4096; i++) {
        table[i * 2] = lineAt(s.crest, i / dpr);
        table[i * 2 + 1] = lineAt(s.side, i / dpr);
      }
      line.fill(table);
      const key = JSON.stringify([s.crest, s.side, s.r, s.x, s.y, s.rows, s.ink]);
      if (key !== planted) dig(s, dpr);
      else if (box) frameFeet(s, dpr);
      planted = key;
      const top = Math.min(...s.crest.map((p) => p[1])) - 0.5 * s.r;
      field = [0, top, Math.max(...s.side.map((p) => p[1])) + 0.3 * s.r, s.height - top];
      const slabs = new Float32Array(SLABS * 4);
      s.slabs.forEach((one, i) => slabs.set(one, i * 4));
      fixed = {
        uZero: 0,
        uDpr: dpr,
        uRes: [canvas.width, canvas.height],
        uDoor: [s.x, s.y, s.r],
        uPic: [s.pic.left, s.pic.top, s.pic.width, s.pic.height],
        uDawn: s.dawn,
        uFoot: s.foot,
        // The brightest spot of the still's sky.
        uSun: [s.pic.left + 0.86 * s.pic.width, s.pic.top - 0.04 * s.pic.height],
        uSlabs: slabs,
        uSlab: s.slabs[0],
        uStack: s.stack,
        uHand: [field[0], field[1], 1 / field[2], 1 / field[3]],
      };
    },
    draw: (m) => {
      if (!painted || !grown || stage.lost || !fixed || canvas.width < 2) return;
      if (m.sheet) hand.fill(m.sheet);
      const now: Uniforms = { uTime: m.time % 900, uCam: [cam[0] + m.tilt[0], cam[1] + m.tilt[1], cam[2]], uFan: m.fan, uGlow: m.glow, uLeaf: [m.angle, m.turn] };
      if (moved) for (const p of [ground, meadow, ring, doorway, glow, smoke, speck]) p.use({ ...fixed, ...UNIT });
      moved = false;
      stage.bind(UNIT.sMask, texMask);
      stage.bind(UNIT.sNoise, texNoise);
      stage.bind(UNIT.sLine, line.texture);
      stage.bind(UNIT.sHand, hand.texture);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clear(gl.COLOR_BUFFER_BIT);
      meadow.use({ ...now, uGust: m.gusts, uBlow: m.blows, uBreath: m.breath, uBloom: m.bloom });
      if (box && title) {
        // The blades before the letters are drawn here first and carried over: one context for all.
        feet.draw(BLADE);
        title.clearRect(0, 0, before.width, before.height);
        title.drawImage(canvas, Math.round(box.left * ratio), Math.round(box.top * ratio), before.width, before.height, 0, 0, before.width, before.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      ground.use(now);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      meadow.use({});
      back.draw(BLADE);
      stage.bind(4, stones[0]);
      stage.bind(5, stones[1]);
      ring.use(now);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      stage.bind(4, leaves[0]);
      stage.bind(5, leaves[1]);
      stage.bind(6, texCoats);
      doorway.use(now);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (m.ringCount) {
        smoke.use(now);
        rings.fill(m.rings.subarray(0, m.ringCount * 8));
        rings.draw(4);
      }
      meadow.use({});
      front.draw(BLADE);
      glow.use(now);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (m.speckCount) {
        speck.use(now);
        specks.fill(m.specks.subarray(0, m.speckCount * 8));
        specks.draw(4);
      }
    },
    dispose: () => {
      window.clearTimeout(digging);
      stage.dispose();
    },
  };
}
