/** The full-size canvas: light on the hero, bent space, the bang, the clouds, the stars. Owns its GL stage; the runner says when to draw. */
import { paintFront, paintPlate } from "./cast";
import { GALAXY_FRAGMENT, GAS_FRAGMENT } from "./gas.glsl";
import type { HotDenseScene } from "./layout";
import { ROOM_FRAGMENT } from "./room.glsl";
import { SPRITE_FRAGMENT, SPRITE_VERT } from "./sprites.glsl";
import { DESKTOP_CENSUS, FLOATS, headCount, PHONE_CENSUS, populate } from "./sprites";
import { createStage, FILL_VERT, type Uniform } from "./stage-gl";
import type { UniverseState } from "./timeline";

const GAS_SIZE = 1280;
const ATLAS = { w: 1024, h: 512 };
const FACES = 8;
const NOTHING = [0, 0, 0, 0];

/** What the page itself lays over the photograph, px (see `veil` in the shader), and the colour under it. */
export interface Veil {
  left: number;
  bottom: number;
  solid: number;
  top: number;
  base: [number, number, number];
}
export interface RoomView {
  /** Where the point is now (it follows a hand that holds it), layer px. */
  x: number;
  y: number;
  /** Seconds, for what drifts. */
  clock: number;
  /** The pointer from the middle of the hero, -1..1: near stars move against far ones. */
  gazeX: number;
  gazeY: number;
}
export interface Room {
  place: (scene: HotDenseScene, dpr: number, veil: Veil) => void;
  /** Readable copies of the photograph and the logo; null = that part is left out. */
  pictures: (still: HTMLImageElement | null, logo: HTMLImageElement | null) => void;
  draw: (state: UniverseState, view: RoomView) => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

export function createRoom(canvas: HTMLCanvasElement, phone: boolean, onReady: () => void): Room | null {
  const stage = createStage(canvas);
  if (!stage) return null;
  const { gl } = stage;
  const room = stage.pass(FILL_VERT, ROOM_FRAGMENT);
  const sprites = stage.pass(SPRITE_VERT, SPRITE_FRAGMENT);
  const bakeGas = stage.pass(FILL_VERT, GAS_FRAGMENT);
  const bakeGalaxies = stage.pass(FILL_VERT, GALAXY_FRAGMENT);
  const blank = () => stage.texture(null, 1, 1);
  let still = blank();
  let logo = blank();
  let plate = blank();
  let has = { still: false, logo: false };
  const front = stage.texture(paintFront(phone ? 512 : 1024, phone ? 288 : 576), 0, 0, true);
  const gasSize = phone ? GAS_SIZE / 2 : GAS_SIZE;
  const gas = stage.texture(null, gasSize, gasSize);
  const atlas = stage.texture(null, ATLAS.w, ATLAS.h);
  let ready = false;
  /** What only a new layout changes; sent to both programs once, not every frame. */
  let fixed: Record<string, Uniform> | null = null;
  let scene: HotDenseScene | null = null;
  let atRest = false;

  const census = phone ? PHONE_CENSUS : DESKTOP_CENSUS;
  const count = headCount(census);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, populate(1418, census), gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);

  stage.whenReady(() => {
    bakeGas.use({ uRes: [gasSize, gasSize], uTime: 0 });
    stage.fill(gas, gasSize, gasSize);
    bakeGalaxies.use({ uRes: [ATLAS.w, ATLAS.h], uTime: 0 });
    stage.fill(atlas, ATLAS.w, ATLAS.h);
    // The stars' program is used once now, so that its first use does not stall the bang.
    sprites.use({ uTime: 0 });
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    gl.bindVertexArray(null);
    ready = true;
    onReady();
  });

  return {
    get ready() {
      return ready;
    },
    get lost() {
      return stage.lost;
    },
    pictures: (stillImage, logoImage) => {
      has = { still: !!stillImage, logo: !!logoImage };
      if (stillImage) {
        still = stage.texture(stillImage, 0, 0, true);
        plate = stage.texture(paintPlate(stillImage, phone ? 780 : 1280, phone ? 439 : 720), 0, 0, true);
      }
      if (logoImage) logo = stage.texture(logoImage, 0, 0, true);
    },
    place: (s, dpr, veil) => {
      scene = s;
      const faces: number[] = [];
      for (let i = 0; i < FACES; i++) faces.push(...(s.faces[i] ? [s.faces[i].x, s.faces[i].y, s.faces[i].r, 0] : NOTHING));
      const box = (r: HotDenseScene["still"]) => (r ? [r.left, r.top, r.width, r.height] : NOTHING);
      fixed = {
        uRes: [canvas.width, canvas.height],
        uSize: [s.width, s.height],
        uDpr: dpr,
        uScale: phone ? 0.72 : s.height / 540,
        uUnit: s.a,
        uReach: s.reach,
        uStill: has.still ? box(s.still) : NOTHING,
        uLogo: has.logo ? box(s.logo) : NOTHING,
        uText: s.text ? box(s.text) : [-999, -999, 1, 1],
        uGap: s.gap,
        uSole: phone ? [veil.solid + 6, veil.bottom * 0.7] : [-2, 1],
        uVeil: [veil.left, veil.bottom, veil.solid, veil.top],
        uBase: veil.base,
        uFaces: faces,
        uPhone: phone ? 1 : 0,
        sStill: 0,
        sLogo: 1,
        sGas: 2,
        sGalaxy: 3,
        sFront: 4,
        sPlate: 5,
      };
      atRest = false;
    },
    draw: (u, view) => {
      if (!ready || !scene || stage.lost || canvas.width < 2) return;
      const resting = u.since < 0 && u.pull === 0;
      if (resting && atRest) return; // Its light does not change at rest: the last picture stays (the runner dims the canvas).
      atRest = resting;
      const now: Record<string, Uniform> = {
        uTime: view.clock,
        uC: [view.x, view.y],
        // Without both pictures nothing can be redrawn, so nothing is bent.
        uLens: has.still && has.logo ? [u.lens * scene.a * 1.7, scene.a * 3.1, u.front * scene.width, u.shock * scene.a * 0.16] : [0, 1, u.front * scene.width, 0],
        uOwn: has.still && has.logo ? u.own : 0,
        uCard: has.logo ? u.card : 0,
        uEven: u.even,
        uPullIn: u.pull,
        uSince: u.since,
      };
      if (fixed) {
        room.use(fixed);
        sprites.use(fixed);
        fixed = null;
      }
      stage.bind(0, still);
      stage.bind(1, logo);
      stage.bind(2, gas);
      stage.bind(3, atlas);
      stage.bind(4, front);
      stage.bind(5, plate);
      room.use({ ...now, uSpill: u.spill, uDark: u.dark, uFlash: u.flash, uGasSize: u.gasSize, uGas: u.gas, uCool: u.cool, uShock: u.shock, uCardSize: u.cardSize });
      stage.fill(null, canvas.width, canvas.height);
      if (resting) return;
      sprites.use({ ...now, uClock: view.clock, uSpread: u.spread, uStars: u.stars, uGalaxies: u.galaxies, uGaze: [view.gazeX, view.gazeY] });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    },
    dispose: () => {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
      stage.dispose();
    },
  };
}
