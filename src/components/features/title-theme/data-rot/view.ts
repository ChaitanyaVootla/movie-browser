/** Data rot: keeps the picture between two frames and puts it on the canvas. */
import { bakeRoom, TILE } from "../kit/surface/bake";
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import type { RotScene } from "./layout";
import type { Rot } from "./rot";
import { KEEP_FRAG, SCREEN_VERT, SHOW_FRAG, TRUTH_FRAG } from "./rot.glsl";

export const PROGRAMS = [[SCREEN_VERT, TRUTH_FRAG], [SCREEN_VERT, KEEP_FRAG], [SCREEN_VERT, SHOW_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3, uTrue: 4, uKept: 5 };
const [KEPT_A, KEPT_B] = [5, 6];

export function rotView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<RotScene, Rot> {
  const [truth, keep, show] = programs;
  const g = glTools(gl);
  g.samplers(programs, UNITS);
  const plain = g.array();
  const [toTrue, toA, toB] = [gl.createFramebuffer(), gl.createFramebuffer(), gl.createFramebuffer()];
  let scene: RotScene | null = null;
  let [px, wasTorn, clean, first] = [1, -1, true, true];

  const target = (frame: WebGLFramebuffer | null, unit: number, w: number, h: number, mips: boolean) => {
    const t = g.texture(unit, { mips });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const wipe = () => {
    gl.clearColor(0, 0, 0, 0);
    for (const f of [toA, toB]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    clean = true;
  };

  return {
    pictures({ still, logo, relief }) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      g.texture(UNITS.uRelief, { mips: true, repeat: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      g.picture(UNITS.uStill, still);
      g.picture(UNITS.uLogo, logo);
      wasTorn = -1;
    },
    scene(s, ratio) {
      scene = s;
      px = ratio;
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      const [w, h] = [Math.round(s.width), Math.round(s.height)];
      target(toTrue, UNITS.uTrue, canvas.width, canvas.height, true);
      target(toA, KEPT_A, w, h, false);
      target(toB, KEPT_B, w, h, false);
      for (const p of programs) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), w, h);
        gl.uniform2f(g.at(p, "uEnd"), s.end[0], s.end[1]);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform2f(g.at(p, "uDark"), s.dark, s.back);
        gl.uniform1f(g.at(p, "uPx"), px);
        gl.uniform1f(g.at(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(g.at(p, "uHigh"), canvas.height);
      }
      [wasTorn, clean, first] = [-1, true, true];
    },
    draw(rot, _clock) {
      const s = scene;
      if (!s) return;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(plain);
      const fill = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (rot.torn !== wasTorn) {
        wasTorn = rot.torn;
        gl.useProgram(truth);
        gl.uniform1f(g.at(truth, "uTorn"), rot.torn);
        gl.bindFramebuffer(gl.FRAMEBUFFER, toTrue);
        gl.viewport(0, 0, canvas.width, canvas.height);
        fill();
        gl.activeTexture(gl.TEXTURE0 + UNITS.uTrue);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      const hurt = rot.since < Infinity;
      if (!hurt && !clean) wipe();
      if (hurt) {
        clean = false;
        gl.useProgram(keep);
        gl.viewport(0, 0, Math.round(s.width), Math.round(s.height));
        gl.uniform1f(g.at(keep, "uSince"), rot.since);
        const pass = (x: number, y: number, dx: number, dy: number, kind: number, wide: number, seed: number) => {
          gl.uniform1i(g.at(keep, "uKept"), first ? KEPT_A : KEPT_B);
          gl.uniform4f(g.at(keep, "uOp"), x, y, dx, dy);
          gl.uniform4f(g.at(keep, "uBy"), kind, wide, seed, 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, first ? toB : toA);
          fill();
          first = !first;
        };
        for (const o of rot.ops.splice(0)) pass(o.x, o.y, o.dx, o.dy, o.kind, o.wide, o.seed);
        if (rot.since > 0) pass(0, 0, 0, 0, -1, 0, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(show);
      gl.uniform1i(g.at(show, "uKept"), first ? KEPT_A : KEPT_B);
      gl.uniform1f(g.at(show, "uHurt"), hurt ? 1 : 0);
      gl.uniform1f(g.at(show, "uCoarse"), rot.coarse);
      gl.uniform1f(g.at(show, "uLine"), rot.line);
      gl.uniform1f(g.at(show, "uTick"), rot.tick);
      gl.uniform1f(g.at(show, "uKick"), rot.kick);
      gl.uniform2f(g.at(show, "uKickAt"), rot.kickAt.x, rot.kickAt.y);
      fill();
      gl.bindVertexArray(null);
    },
    dispose() {
      [toTrue, toA, toB].forEach((f) => gl.deleteFramebuffer(f));
      g.dispose();
    },
  };
}
