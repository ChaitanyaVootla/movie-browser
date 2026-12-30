/** Stolen plans: draws the glow small, blurs it, then dark, lines and letters on the page. */
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import { createRng } from "../kit/rng";
import { bakeRoom, TILE } from "../kit/surface/bake";
import { BLUR_FRAG, createGlow } from "./glow";
import type { PlansScene } from "./layout";
import { drawPlans, LAYERS, LINE_FLOATS } from "./lines";
import type { Plans } from "./plans";
import { DARK_FRAG, LINE_FRAG, LINE_VERT, LOGO_FRAG, LOGO_VERT, SCREEN_VERT } from "./shaders";

export const PROGRAMS = [[SCREEN_VERT, DARK_FRAG], [LINE_VERT, LINE_FRAG], [SCREEN_VERT, BLUR_FRAG], [LOGO_VERT, LOGO_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3, uNear: 4, uWide: 5, uFrom: 6 };
/** The drawing is always the same one. */
const SEED = 77;

export function plansView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<PlansScene, Plans> {
  const [dark, line, blur, logo] = programs;
  const g = glTools(gl);
  g.samplers(programs, UNITS);
  const lines = drawPlans(createRng(SEED));
  const count = lines.length / LINE_FLOATS;
  const array = g.array();
  g.buffer(gl.ARRAY_BUFFER, lines);
  g.attribute(0, 4, LINE_FLOATS * 4, 0, 1);
  g.attribute(1, 4, LINE_FLOATS * 4, 16, 1);
  g.attribute(2, 2, LINE_FLOATS * 4, 32, 1);
  const plain = g.array();
  gl.bindVertexArray(null);
  const glow = createGlow(gl, g, blur, { near: UNITS.uNear, wide: UNITS.uWide, from: UNITS.uFrom });
  let scene: PlansScene | null = null;
  let px = 1;

  return {
    pictures({ still, logo: letters, relief }) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      g.texture(UNITS.uRelief, { mips: true, repeat: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      g.picture(UNITS.uStill, still);
      g.texture(UNITS.uLogo, { mips: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, letters);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    scene(s, ratio) {
      scene = s;
      px = ratio;
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      glow.size(s.width, s.height);
    },
    draw(plans, clock) {
      const s = scene;
      if (!s) return;
      const ball = [s.cx, s.cy, s.r * plans.zoom, plans.tilt] as const;
      gl.disable(gl.DEPTH_TEST);

      gl.useProgram(line);
      gl.uniform4fv(g.at(line, "uLayer"), plans.layers);
      gl.uniform1fv(g.at(line, "uLift"), plans.lift);
      gl.uniform4f(g.at(line, "uBall"), ...ball);
      gl.uniform4f(g.at(line, "uSide"), s.side[0], s.side[1], s.side[2], plans.roll);
      gl.uniform4f(g.at(line, "uHand"), plans.hand.x, plans.hand.y, plans.hand.on, 0);
      gl.uniform4f(g.at(line, "uPing"), plans.ping.x, plans.ping.y, plans.ping.r, plans.ping.on);
      gl.uniform4f(g.at(line, "uShow"), plans.built, plans.scan, plans.scanOn, plans.way);
      gl.uniform4f(g.at(line, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
      gl.uniform2f(g.at(line, "uSize"), s.width, s.height);
      gl.uniform1f(g.at(line, "uTime"), clock);
      gl.uniform1f(g.at(line, "uHot"), plans.hot);
      gl.uniform1f(g.at(line, "uFly"), plans.fly);
      const strokes = (thin: number, power: number) => {
        gl.useProgram(line);
        gl.bindVertexArray(array);
        gl.uniform1f(g.at(line, "uThin"), thin);
        gl.uniform1f(g.at(line, "uSoft"), s.phone ? 0.6 : 1.5);
        gl.uniform1f(g.at(line, "uPower"), power * plans.power);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.bindVertexArray(plain);
      };
      glow.shine(() => strokes(1.6, s.phone ? 0.09 : 0.15));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const shell = plans.power * Math.min(1, plans.built * plans.built) * plans.layers[LAYERS.hullUp * 4 + 1] * (1 - plans.open * 0.7);
      for (const p of [dark, logo]) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uBall"), ...ball);
        gl.uniform1f(g.at(p, "uFlare"), plans.flare);
        gl.uniform1f(g.at(p, "uShell"), Math.min(1.4, shell));
      }
      gl.useProgram(dark);
      gl.uniform4f(g.at(dark, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
      gl.uniform2f(g.at(dark, "uSeam"), s.seam[0], s.seam[1]);
      gl.uniform1f(g.at(dark, "uTime"), clock);
      gl.uniform1f(g.at(dark, "uPx"), px);
      gl.uniform1f(g.at(dark, "uHigh"), canvas.height);
      gl.uniform1f(g.at(dark, "uFloor"), s.floor);
      gl.uniform1f(g.at(dark, "uPhone"), s.phone ? 1 : 0);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE);
      strokes(Math.max(0.42, 0.62 / Math.sqrt(px)), s.phone ? 0.42 : 0.66);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(logo);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
    dispose() {
      glow.dispose();
      g.dispose();
    },
  };
}
