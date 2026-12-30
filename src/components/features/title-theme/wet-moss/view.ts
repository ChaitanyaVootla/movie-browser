/** Wet moss: puts mist, wood, moss, letters and drops on the canvas. */
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import { createRng } from "../kit/rng";
import { bakeRoom, TILE } from "../kit/surface/bake";
import type { Grove } from "./grove";
import type { MossScene } from "./layout";
import { ballMesh, frondMesh, sprigMesh, woodMesh, type Mesh } from "./meshes";
import { AIR_FRAG, BALL_FRAG, BALL_VERT, DEW_FRAG, DEW_VERT, DROP_FRAG, DROP_VERT, FROND_FRAG, FROND_VERT, LOGO_FRAG, LOGO_VERT, SCREEN_VERT, SPRIG_FRAG, SPRIG_VERT, WOOD_FRAG, WOOD_VERT } from "./moss.glsl";

export const PROGRAMS = [[SCREEN_VERT, AIR_FRAG], [WOOD_VERT, WOOD_FRAG], [BALL_VERT, BALL_FRAG], [SPRIG_VERT, SPRIG_FRAG], [FROND_VERT, FROND_FRAG], [LOGO_VERT, LOGO_FRAG], [DROP_VERT, DROP_FRAG], [DEW_VERT, DEW_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3, uGrid: 4 };
const MOST = 380;
/** Points of light on the still's own moss. */
const AFAR = 1500;

interface Batch {
  program: WebGLProgram;
  array: WebGLVertexArrayObject | null;
  points: number;
  count: number;
}

export function mossView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<MossScene, Grove> {
  const [air, wood, ball, sprig, frond, logo, drop, dew] = programs;
  const g = glTools(gl);
  g.samplers(programs, UNITS);
  const plain = g.array();
  const dropData = new Float32Array(MOST * 8);
  const dropArray = g.array();
  const dropAt = g.buffer(gl.ARRAY_BUFFER, dropData.byteLength, true);
  g.attribute(0, 4, 32, 0, 1);
  g.attribute(1, 4, 32, 16, 1);
  gl.bindVertexArray(null);
  const [starMesh, halfBall, leafMesh] = [sprigMesh(), ballMesh(), frondMesh()];
  let batches: Batch[] = [];
  let lights: { array: WebGLVertexArrayObject | null; count: number } | null = null;
  let scene: MossScene | null = null;
  let px = 1;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /** A mesh, its attributes (floats each), and one row of `each` per instance. */
  const batch = (program: WebGLProgram, mesh: Mesh, parts: number[], rows: number[][], each: number[]): Batch => {
    const array = g.array();
    g.buffer(gl.ARRAY_BUFFER, mesh.points);
    const lay = (sizes: number[], from: number, per: number) => {
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      let at = 0;
      sizes.forEach((n, i) => {
        g.attribute(from + i, n, stride, at, per);
        at += n * 4;
      });
    };
    lay(parts, 0, 0);
    if (each.length) {
      g.buffer(gl.ARRAY_BUFFER, new Float32Array(rows.flat()));
      lay(each, parts.length, 1);
    }
    g.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order);
    gl.bindVertexArray(null);
    return { program, array, points: mesh.order.length, count: each.length ? rows.length : 1 };
  };

  return {
    pictures({ still, logo: letters, relief }) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      g.texture(UNITS.uRelief, { mips: true, repeat: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      g.picture(UNITS.uStill, still);
      g.picture(UNITS.uLogo, letters);
    },
    scene(s, ratio, { forest }) {
      scene = s;
      px = ratio;
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      batches = [
        ...forest.woods.map((w) => batch(wood, woodMesh(w.line), [3, 3, 3], [], [])),
        batch(ball, halfBall, [3], forest.balls.map((b) => [b.x, b.y, b.z, b.r * 0.88, b.tie, 0, 0, 0]), [4, 4]),
        batch(sprig, starMesh, [3, 2], forest.sprigs.map((p) => [p.x, p.y, p.z, p.r, p.n[0], p.n[1], p.n[2], p.tone, p.open, p.tie, p.seed, p.wide]), [4, 4, 4]),
        batch(frond, leafMesh, [4], forest.fronds.map((f) => [f.x, f.y, f.long, f.angle, f.curl, f.seed, 0, 0]), [4, 4]),
      ];
      const rng = createRng(11);
      const dots = [...forest.dew.map((d) => [d.x, d.y, d.z, d.r, rng(), d.tie, 0, 0]), ...Array.from({ length: s.phone ? AFAR / 2 : AFAR }, () => [rng(), rng() * 0.86, 0, 0.25 + 0.75 * rng() ** 2, rng(), 0, 1, 0])];
      const array = g.array();
      g.buffer(gl.ARRAY_BUFFER, new Float32Array(dots.flat()));
      g.attribute(0, 4, 32, 0, 1);
      g.attribute(1, 4, 32, 16, 1);
      gl.bindVertexArray(null);
      lights = { array, count: dots.length };
    },
    draw(grove) {
      const s = scene;
      if (!s) return;
      g.texture(UNITS.uGrid);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, grove.cols, grove.rows, 0, gl.RGBA, gl.FLOAT, grove.grid);
      for (const p of programs) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
        gl.uniform2f(g.at(p, "uCells"), grove.cols, grove.rows);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform2f(g.at(p, "uLand"), s.end, s.ink.top - 92);
        gl.uniform1f(g.at(p, "uAir"), grove.air);
        gl.uniform1f(g.at(p, "uSun"), grove.sun);
        gl.uniform1f(g.at(p, "uBough"), grove.bough);
        gl.uniform1f(g.at(p, "uPx"), px);
        gl.uniform1f(g.at(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(g.at(p, "uHigh"), canvas.height);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(air);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      for (const b of batches) {
        gl.useProgram(b.program);
        gl.bindVertexArray(b.array);
        gl.drawElementsInstanced(gl.TRIANGLES, b.points, gl.UNSIGNED_SHORT, 0, b.count);
      }
      gl.depthMask(false);
      if (lights) {
        gl.useProgram(dew);
        gl.bindVertexArray(lights.array);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lights.count);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(logo);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      let n = 0;
      const put = (x: number, y: number, w: number, h: number, alpha: number, tear: number, dense: number) => n < MOST && dropData.set([x, y, w, h, alpha, tear, dense, 0], n++ * 8);
      grove.hanging.forEach((h, i) => {
        const d = grove.forest.drips[i];
        const w = 1.6 + 3.1 * h.size;
        if (h.size > 0.06 && d.x < s.end - 14) put(d.x, d.y + grove.bough * d.tie + w * 1.25 - 2, w, w * (1.2 + 0.35 * h.size), 1, 1, 1);
      });
      for (const d of grove.drops) {
        const w = d.kind === "bit" ? 1.1 + 3 * d.size : 1.6 + 3.1 * d.size;
        const long = d.kind === "fall" ? 1.2 + Math.min(4.2, Math.abs(d.vy) / 190) : d.kind === "run" ? 1.5 : 1;
        put(d.x, d.y, d.kind === "fall" ? w * 0.72 : w, w * long, Math.min(1, d.life * (d.kind === "bit" ? 5 : 3)) * (d.kind === "fall" ? 0.85 : 1), d.kind === "bit" ? 0 : 1, d.kind === "fall" ? 0.5 : 1);
      }
      if (n) {
        gl.useProgram(drop);
        gl.bindVertexArray(dropArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, dropAt);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, dropData, 0, n * 8);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => g.dispose(),
  };
}
