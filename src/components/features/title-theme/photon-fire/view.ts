/** Photon fire: the threads small and blurred, then space and still, the threads, the letters. */
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import { createRng } from "../kit/rng";
import { bakeRoom, TILE } from "../kit/surface/bake";
import { BLUR_FRAG, createGlow } from "../stolen-plans/glow";
import { LOGO_VERT, SCREEN_VERT } from "../stolen-plans/shaders";
import type { PhotonScene } from "./layout";
import type { Photon } from "./photon";
import { LOGO_FRAG, PIECES, SPACE_FRAG, STRAND_FRAG, STRAND_VERT } from "./shaders";
import { spinStrands, STRAND_FLOATS } from "./strands";

export const PROGRAMS = [[SCREEN_VERT, SPACE_FRAG], [STRAND_VERT, STRAND_FRAG], [SCREEN_VERT, BLUR_FRAG], [LOGO_VERT, LOGO_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3, uNear: 4, uWideGlow: 5, uFrom: 6 };

export function photonView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<PhotonScene, Photon> {
  const [space, strand, blur, logo] = programs;
  const g = glTools(gl);
  // Not for the threads: their uFrom is a place, not a picture.
  g.samplers([space, blur, logo], UNITS);
  g.samplers([strand], { uRoom: UNITS.uRoom });
  const strands = spinStrands(createRng(5));
  const count = strands.length / STRAND_FLOATS;
  const array = g.array();
  g.buffer(gl.ARRAY_BUFFER, strands);
  g.attribute(0, 4, STRAND_FLOATS * 4, 0, 1);
  g.attribute(1, 4, STRAND_FLOATS * 4, 16, 1);
  const plain = g.array();
  gl.bindVertexArray(null);
  const glow = createGlow(gl, g, blur, { near: UNITS.uNear, wide: UNITS.uWideGlow, from: UNITS.uFrom });
  let scene: PhotonScene | null = null;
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
    draw(light) {
      const s = scene;
      if (!s) return;
      gl.disable(gl.DEPTH_TEST);
      for (const p of [space, strand, logo]) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uStar"), s.star.x, s.star.y, s.star.r, light.star);
        gl.uniform4fv(g.at(p, "uBurst"), light.bursts);
        gl.uniform1f(g.at(p, "uFlow"), light.flow);
        gl.uniform1f(g.at(p, "uWide"), s.wide);
        gl.uniform1f(g.at(p, "uRing"), light.ring);
        gl.uniform1f(g.at(p, "uGather"), light.gather);
      }
      gl.useProgram(strand);
      const flat = (way: PhotonScene["gold"]) => way.flatMap((p) => [p.x, p.y]);
      gl.uniform2fv(g.at(strand, "uGold"), flat(s.gold));
      gl.uniform2fv(g.at(strand, "uBlue"), flat(s.blue));
      gl.uniform2fv(g.at(strand, "uTrail"), light.trail);
      gl.uniform2f(g.at(strand, "uFrom"), s.hand.x, s.hand.y);
      gl.uniform3f(g.at(strand, "uPull"), light.pull.x, light.pull.y, light.pull.on);
      gl.uniform1f(g.at(strand, "uGrown"), light.grown);
      gl.uniform1f(g.at(strand, "uTailOn"), light.trailOn);
      const threads = (thin: number, power: number) => {
        gl.useProgram(strand);
        gl.bindVertexArray(array);
        gl.uniform1f(g.at(strand, "uThin"), thin);
        gl.uniform1f(g.at(strand, "uPower"), power);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (PIECES + 1) * 2, count);
        gl.bindVertexArray(plain);
      };
      const small = s.phone ? 0.5 : 1;
      glow.shine(() => threads(1.8, 0.4 * small));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(space);
      gl.uniform4f(g.at(space, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
      gl.uniform2f(g.at(space, "uSeam"), s.seam[0], s.seam[1]);
      gl.uniform1f(g.at(space, "uPx"), px);
      gl.uniform1f(g.at(space, "uHigh"), canvas.height);
      gl.uniform1f(g.at(space, "uPhone"), s.phone ? 1 : 0);
      gl.uniform1f(g.at(space, "uFlare"), light.flare);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE);
      threads(Math.max(0.42, 0.6 / Math.sqrt(px)), 0.6 * small);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(logo);
      gl.uniform2f(g.at(logo, "uLamp"), s.gold[0].x, s.gold[0].y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
    dispose() {
      glow.dispose();
      g.dispose();
    },
  };
}
