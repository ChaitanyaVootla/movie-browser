/** Draws cup, saucer, tea and spoon on their own small canvas: real geometry with one soft shadow, sent again only when something moved. */
import { CHINA_FS, CHINA_VS, PART, SHADE_FS, SHADE_VS } from "./china.glsl";
import { createGl } from "./gl";
import { paintCup, paintSaucer } from "./print";
import { cup, disc, handle, saucer, spoon } from "./shapes";
import { spoonModel, type SpoonPose } from "./spoon-pose";
import { CAMERA, EYE, KEY, LAMP, type Vec } from "./view";

export interface CupState {
  spoon: SpoonPose;
  /** How fast the tea turns, 0..1; how far it has turned (rad); how deep the eye is, 0..1. */
  whirl: number;
  turned: number;
  /** How its streaks are wound (signed). */
  wind: number;
  eye: number;
  /** Seconds since the rim was struck; < 0 = not. */
  ring: number;
  /** 0 = in the room, 1 = at the bottom. */
  sunk: number;
  /** The table fades out between these two heights (px of the canvas, from its lower edge), as the page's picture does. */
  foot: readonly [number, number];
  flash: number;
  /** Where the far window stands as seen from the cup, and its half height (tan). */
  window: Vec;
  windowSize: number;
  /** The whole cup: lifted, and tipped about the line of sight and across it (rad). */
  sway: readonly [lift: number, roll: number, pitch: number];
}
export interface CupStage {
  draw: (state: CupState) => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

const SHADE = 1024;

export function createCupStage(canvas: HTMLCanvasElement, onReady: () => void): CupStage | null {
  const stage = createGl(canvas, true);
  if (!stage) return null;
  const { gl } = stage;
  const china = stage.pass("china", CHINA_VS, CHINA_FS);
  const shade = stage.pass("shade", SHADE_VS, SHADE_FS);
  const parts = {
    cup: stage.mesh(cup()),
    saucer: stage.mesh(saucer()),
    handle: stage.mesh(handle()),
    spoon: stage.mesh(spoon()),
    tea: stage.mesh(disc(34, 72, 1.3)),
    ground: stage.mesh(disc(6, 48, 1)),
  };
  const depth = stage.depthTarget(SHADE);
  let ready = false;
  const prints: (WebGLTexture | null)[] = [];
  // The prints are painted in small steps with the page in between: at once they would hold it up for a third of a second.
  const jobs: (() => void)[] = [];
  let timer = 0;
  const work = () => {
    if (stage.lost) return;
    jobs.shift()?.();
    if (jobs.length) timer = window.setTimeout(work, 0);
  };
  stage.whenReady(() => {
    const [a, b] = [paintCup(jobs), paintSaucer(jobs)];
    if (!a || !b) return;
    jobs.push(
      () => prints.push(stage.texture(a, true)),
      () => prints.push(stage.texture(b, true)),
      () => {
        ready = true;
        onReady();
      }
    );
    work();
  });
  /** What the shadow was last drawn for. */
  let cast = "";

  return {
    get ready() {
      return ready;
    },
    get lost() {
      return stage.lost;
    },
    draw: (s) => {
      if (!ready || stage.lost || canvas.width < 2) return;
      const body = swayed(s.sway);
      const { model, dip } = spoonModel(s.spoon, body);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const pose = [s.spoon.angle, s.spoon.cocked, s.spoon.held, ...s.sway].map((v) => v.toFixed(4)).join();
      if (pose !== cast) {
        cast = pose;
        shade.use({ uLamp: LAMP, uModel: body });
        depth.begin();
        parts.cup();
        parts.saucer();
        parts.handle();
        shade.use({ uModel: model });
        parts.spoon();
        depth.end();
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      stage.bind(0, depth.texture);
      stage.bind(1, prints[0]);
      stage.bind(2, prints[1]);
      china.use({
        uCamera: CAMERA,
        uLamp: LAMP,
        uModel: body,
        uEye: EYE,
        uKey: KEY,
        uSunk: s.sunk,
        uFoot: [...s.foot],
        uFlash: s.flash,
        uGlint: s.ring >= 0 ? Math.exp(-s.ring * 9) : 0,
        uWindow: [...s.window, s.windowSize],
        uTea: [s.whirl, s.turned, s.ring, s.eye],
        uDip: [dip[0], dip[1], Math.min(1, Math.abs(s.spoon.speed) / 7), s.wind],
        sShade: 0,
        sCup: 1,
        sSaucer: 2,
      });
      const part = (k: number) => china.use({ kPart: k });
      if (s.sunk < 0.98) {
        gl.depthMask(false);
        part(PART.ground);
        parts.ground();
        gl.depthMask(true);
      }
      part(PART.saucer);
      parts.saucer();
      part(PART.handle);
      parts.handle();
      part(PART.cup);
      parts.cup();
      part(PART.tea);
      parts.tea();
      china.use({ kPart: PART.spoon, uModel: model });
      parts.spoon();
      gl.bindVertexArray(null);
    },
    dispose: () => {
      window.clearTimeout(timer);
      stage.dispose();
    },
  };
}

/** The cup's own small movement as a matrix (column-major). */
function swayed([lift, roll, pitch]: readonly [number, number, number]): number[] {
  const [cr, sr, cp, sp] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch)];
  return [cr, sr, 0, 0, -sr * cp, cr * cp, sp, 0, sr * sp, -cr * sp, cp, 0, 0, lift, 0, 1];
}
