/** The canvas that takes the still's place under the page's own fades: owns its GL and draws one moment of the morning. */
import { skyRamp, STOPS } from "./colours";
import { DAWN_FRAGMENT } from "./dawn.glsl";
import type { SunriseScene } from "./layout";
import { createLife, type Life } from "./life";
import { breathe, cutPlates, noiseBytes } from "./plates";
import { herdAtlas } from "./sprites";
import { createStage, FILL_VERT } from "./stage";

export interface Moment {
  time: number;
  /** The disc's centre, layer px, and its height in radii. */
  x: number;
  y: number;
  c: number;
  /** Stretched (+) or squashed (-) by the tearing. */
  jolt: number;
  front: number;
  level: number;
  /** The disc a little larger (1 = as laid out). */
  swell: number;
  /** 0..1: how much light runs out over the title's side. */
  open: number;
  flash: number;
  heat: number;
  /** The cub's ear, radians; the father's breath, 0..1. */
  ear: number;
  breath: number;
  birds: Float32Array;
  birdCount: number;
  herd: Float32Array;
  herdCount: number;
}

export interface Land {
  readonly ready: boolean;
  readonly lost: boolean;
  place: (scene: SunriseScene, dpr: number, base: readonly [number, number, number]) => void;
  draw: (m: Moment) => void;
  dispose: () => void;
}

export async function createLand(canvas: HTMLCanvasElement, still: HTMLImageElement, phone: boolean, onReady: () => void): Promise<Land | null> {
  const plates = await cutPlates(still, phone ? 960 : 1280, phone ? 540 : 720);
  if (!plates) return null;
  await breathe();
  const noise = noiseBytes(256, 94);
  await breathe();
  const stage = createStage(canvas);
  if (!stage) return null;
  const { gl } = stage;
  const pass = stage.pass(FILL_VERT, DAWN_FRAGMENT);
  const { width: w, height: h } = plates;
  const textures = [stage.bytes(plates.lions, w, h, "mips"), stage.bytes(plates.land, w, h, "mips"), stage.bytes(plates.map, w, h, "mips"), stage.bytes(noise, 256, 256, "repeat")];
  const life: Life = createLife(stage, textures[0], textures[3], herdAtlas());
  const ramp = new Float32Array(STOPS * 3);
  let fixed: Record<string, number | readonly number[]> | null = null;
  let moved = true;
  let radius = 0;
  let ready = false;
  stage.whenReady(() => {
    ready = true;
    life.warm();
    onReady();
  });
  return {
    get ready() {
      return ready;
    },
    get lost() {
      return stage.lost;
    },
    place: (s, dpr, base) => {
      radius = s.radius;
      moved = true;
      fixed = {
        uRes: [canvas.width, canvas.height],
        uDpr: dpr,
        uPic: [s.pic.left, s.pic.top, s.pic.width, s.pic.height],
        uHy: s.horizon,
        uFold: s.fold,
        uBase: base,
        uPhone: s.phone ? 1 : 0,
        uEdge: s.edge,
        uText: [s.text.top, s.text.right, s.text.over],
        sLions: 0,
        sLand: 1,
        sMap: 2,
        sNoise: 3,
      };
      life.place(s, dpr, canvas.width, canvas.height);
    },
    draw: (m) => {
      if (!ready || stage.lost || !fixed || canvas.width < 2) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      textures.forEach((t, i) => stage.bind(i, t));
      if (moved) pass.use(fixed);
      moved = false;
      pass.use({
        uTime: m.time % 900,
        uSun: [m.x, m.y, radius * m.swell],
        uC: m.c,
        uJolt: m.jolt,
        uRamp: skyRamp(m.level, ramp),
        uFront: m.front,
        uLevel: m.level,
        uDay: Math.max(0, m.level) ** 1.4,
        uNight: Math.max(0, -m.level),
        uFlash: m.flash,
        uHeat: m.heat,
        uOpen: m.open,
        uEar: m.ear,
        uBreath: m.breath,
      });
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const up = Math.max(0, m.level);
      const hot = [1, 0.36 + 0.3 * up, 0.06 + 0.2 * up].map((v) => v * (1 - Math.max(0, -m.level)));
      life.draw({ ...m, dark: [0.07 + 0.07 * up, 0.022 + 0.024 * up, 0.022 + 0.006 * up], gold: hot });
    },
    dispose: () => stage.dispose(),
  };
}
