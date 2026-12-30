/** Draws the ground under the words. It is carved once, a strip at a time, and from then on only lit. */
import type { Cut } from "./cuts";
import { meshOf, ribbons, tellTo } from "./gl";
import { EYE, groundDistance, landHeight, landTop, lensOf, onRock, toGround, type StarScene } from "./layout";
import type { Play } from "./play";
import { CARVE_FRAG, FULL_VERT, LIGHT_FRAG, ROCK_CUT_FRAG } from "./rock.glsl";
import { CUT_VERT } from "./saber.glsl";

export const ROCK_PROGRAMS = [
  [FULL_VERT, CARVE_FRAG],
  [FULL_VERT, LIGHT_FRAG],
  [CUT_VERT, ROCK_CUT_FRAG],
] as const;
/** The ground comes in this many strips, one a picture. */
const STRIPS = 16;
/** How strongly the blade lights the ground. */
const LAMP = 9;
/** px round a line that its heat colours. */
const AIR = 15;

export interface Rock {
  place: (s: StarScene, dpr: number) => void;
  /** Carves one more strip; true when all of it is there. */
  carve: () => boolean;
  readonly carved: boolean;
  draw: (p: Play, grown: number) => void;
  dispose: () => void;
}

export function createRock(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Rock {
  const canvas = gl.canvas;
  const [carve, light, cut] = programs;
  const [tellCarve, tellLight, tellCut] = programs.map((p) => tellTo(gl, p));
  const fine = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
  const bare = gl.createVertexArray();
  const lines = meshOf(gl, [4, 4]);
  const corners = new Float32Array(8 * 6 * 900);
  let built = "";
  const frame = gl.createFramebuffer();
  let picture: WebGLTexture | null = null;
  let scene: StarScene | null = null;
  let ratio = 1;
  let strip = STRIPS;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const p of [light, cut]) {
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, "uRock"), 0);
  }

  const where = (tell: ReturnType<typeof tellTo>, s: StarScene) => {
    tell("uView", s.width, landHeight(s), ratio, canvas.height);
    tell("uCam", s.width / 2, lensOf(s), EYE.height, landTop(s));
    tell("uRidge", s.ridge.x0, s.ridge.x1, s.ridge.left, s.ridge.right);
    tell("uSpan", s.foot, s.phone ? 90 : 60, s.photo.left + s.photo.width * 0.1, s.photo.left + s.photo.width * 0.62);
  };

  return {
    place(s, dpr) {
      scene = s;
      ratio = dpr;
      strip = 0;
      if (picture) gl.deleteTexture(picture);
      picture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, fine ? gl.RGBA16F : gl.RGBA8, canvas.width, canvas.height);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    get carved() {
      return strip >= STRIPS;
    },
    carve() {
      if (!scene || strip >= STRIPS) return true;
      const all = canvas.height;
      const [a, b] = [Math.floor((strip / STRIPS) * all), Math.ceil(((strip + 1) / STRIPS) * all)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, a, canvas.width, b - a);
      gl.disable(gl.BLEND);
      gl.useProgram(carve);
      where(tellCarve, scene);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      strip++;
      return strip >= STRIPS;
    },
    draw(p, grown) {
      if (!scene || !picture || strip < STRIPS) return;
      const s = scene;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.disable(gl.BLEND);
      gl.useProgram(light);
      where(tellLight, s);
      const { pose, whirl } = p;
      const deep = Math.sqrt(Math.max(0, 1 - Math.min(1, pose.s) ** 2)) * (p.reach / lensOf(s)) * EYE.blade + (1 - pose.z) * 3;
      const [mx, my] = p.mouth();
      const [tx, ty] = p.tip(pose, Math.max(0.02, Math.min(1, p.len)));
      let a = toGround(s, mx, my, EYE.blade + (1 - pose.z) * 3);
      let b = toGround(s, tx, ty, EYE.blade + deep);
      if (p.touch.k > 0.05 && onRock(s, tx, ty)) {
        const z = groundDistance(s, tx, ty);
        const g = toGround(s, tx, ty, z);
        const k = Math.min(1, p.touch.k * 1.5);
        b = [b[0] + (g[0] - b[0]) * k, b[1] + (0.1 - b[1]) * k, b[2] + (z - b[2]) * k];
      }
      if (whirl > 0) {
        // A wheel of light: it shines from its middle, evenly.
        const m = toGround(s, pose.x, pose.y, EYE.blade + (1 - pose.z) * 3);
        a = a.map((v, i) => v + (m[i] - 0.25 - v) * whirl) as typeof a;
        b = b.map((v, i) => v + (m[i] + 0.25 - v) * whirl) as typeof b;
      }
      const power = p.power * Math.min(1, p.len);
      tellLight("uA", a[0], a[1], a[2], power);
      tellLight("uB", b[0], b[1], b[2]);
      const t = p.touch;
      if (t.stuff === "rock" && t.k > 0.01) {
        const z = groundDistance(s, t.x, t.y);
        const g = toGround(s, t.x, t.y, z);
        tellLight("uHot", g[0], 0.12, z - 0.05, t.k);
      } else tellLight("uHot", 0, 0, 0, 0);
      const { words } = s;
      tellLight("uCalm", words.left, words.top, words.left + words.width, words.top + words.height);
      tellLight("uGrow", grown, LAMP);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const cuts: Cut[] = p.marks.cuts.filter((c) => c.stuff === "rock");
      if (!cuts.length) return;
      const is = `${p.marks.id} ${p.marks.changed.rock} ${p.scale}`;
      if (is !== built) lines.fill(corners, ribbons(cuts, AIR * p.scale, corners));
      built = is;
      gl.enable(gl.BLEND);
      gl.useProgram(cut);
      tellCut("uView", s.width, landHeight(s), ratio, canvas.height);
      tellCut("uTime", p.time, landTop(s));
      tellCut("uLand", Math.min(s.ridge.left, s.ridge.right), s.foot - 30, p.scale);
      gl.bindVertexArray(lines.vao);
      gl.drawArrays(gl.TRIANGLES, 0, lines.count);
    },
    dispose() {
      gl.deleteTexture(picture);
      gl.deleteFramebuffer(frame);
      picture = null;
    },
  };
}
