/** Corn rows: puts sky, stalks, letters and chaff on the canvas, the farthest first. */
import { bakeRoom, TILE } from "../kit/surface/bake";
import { CHAFF_FRAG, CHAFF_VERT, LOGO_FRAG, LOGO_VERT, SCREEN_VERT, SKY_FRAG, STALK_FRAG, STALK_VERT } from "./corn.glsl";
import { MOVE_FLOATS, type Field } from "./field";
import { glTools } from "./gl-tools";
import { ridgeOf, SHAPES, type CornScene } from "./layout";
import type { View } from "./run-own";
import { POINT_FLOATS, stalkMesh } from "./stalk";

export const PROGRAMS = [[SCREEN_VERT, SKY_FRAG], [STALK_VERT, STALK_FRAG], [LOGO_VERT, LOGO_FRAG], [CHAFF_VERT, CHAFF_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3 };
const STAND_FLOATS = 8;
const MOST_CHAFF = 240;
/** From this many px a metre on a stalk is drawn with all its leaves. */
const FINE_FROM = 56;

interface Batch {
  array: WebGLVertexArrayObject | null;
  points: number;
  count: number;
  before: boolean;
}

export function cornView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<CornScene, Field> {
  const [sky, stalk, logo, bit] = programs;
  const g = glTools(gl);
  const meshes = [false, true].flatMap((fine) => Array.from({ length: SHAPES }, (_, i) => {
    const mesh = stalkMesh(i + 1, fine);
    return { points: g.buffer(gl.ARRAY_BUFFER, mesh.points), order: mesh.order, orderAt: (g.array(), g.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order)) };
  }));
  g.samplers(programs, UNITS);
  const plain = g.array();
  const chaffData = new Float32Array(MOST_CHAFF * 8);
  const chaffArray = g.array();
  const chaffAt = g.buffer(gl.ARRAY_BUFFER, chaffData.byteLength, true);
  g.attribute(0, 4, 32, 0, 1);
  g.attribute(1, 4, 32, 16, 1);
  gl.bindVertexArray(null);
  let batches: Batch[] = [];
  let order: number[] = [];
  let moved = new Float32Array(0);
  let moveAt: WebGLBuffer | null = null;
  let scene: CornScene | null = null;
  let px = 1;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);

  return {
    pictures({ still, logo: letters, relief }) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      g.texture(UNITS.uRelief, { mips: true, repeat: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, relief);
      gl.generateMipmap(gl.TEXTURE_2D);
      g.picture(UNITS.uStill, still);
      g.picture(UNITS.uLogo, letters);
    },
    scene(s, ratio, field) {
      scene = s;
      px = ratio;
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      // Farthest first, cut into the rows behind and before the letters, and by mesh.
      const group = (i: number) => {
        const p = field.stalks[i];
        return (p.k < s.title ? 0 : 100) + (p.k < FINE_FROM ? 0 : SHAPES) + p.shape;
      };
      order = field.stalks.map((_, i) => i).sort((a, b) => group(a) - group(b) || a - b);
      const stands = new Float32Array(order.length * STAND_FLOATS);
      order.forEach((i, j) => {
        const p = field.stalks[i];
        stands.set([p.x, p.root, p.k, p.yaw, p.size, p.tone, p.seed, 0], j * STAND_FLOATS);
      });
      moved = new Float32Array(order.length * MOVE_FLOATS);
      gl.bindVertexArray(null);
      const standAt = g.buffer(gl.ARRAY_BUFFER, stands);
      moveAt = g.buffer(gl.ARRAY_BUFFER, moved.byteLength, true);
      batches = [];
      for (let from = 0; from < order.length; ) {
        const which = group(order[from]);
        let to = from;
        while (to < order.length && group(order[to]) === which) to++;
        const mesh = meshes[which % 100];
        const array = g.array();
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points);
        g.attribute(0, 3, POINT_FLOATS * 4, 0);
        g.attribute(1, 3, POINT_FLOATS * 4, 12);
        g.attribute(2, 4, POINT_FLOATS * 4, 24);
        gl.bindBuffer(gl.ARRAY_BUFFER, standAt);
        g.attribute(3, 4, STAND_FLOATS * 4, from * STAND_FLOATS * 4, 1);
        g.attribute(4, 4, STAND_FLOATS * 4, from * STAND_FLOATS * 4 + 16, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, moveAt);
        g.attribute(5, 4, MOVE_FLOATS * 4, from * MOVE_FLOATS * 4, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.orderAt);
        batches.push({ array, points: mesh.order.length, count: to - from, before: which < 100 });
        from = to;
      }
      gl.bindVertexArray(null);
    },
    draw(field, clock) {
      const s = scene;
      if (!s) return;
      const hill = ridgeOf(s);
      for (const p of programs) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform4f(g.at(p, "uLand"), s.horizon, s.end, s.top, s.title);
        gl.uniform4f(g.at(p, "uRidge"), hill.left, hill.right, hill.from, hill.to);
        gl.uniform1f(g.at(p, "uTime"), clock);
        gl.uniform1f(g.at(p, "uRed"), field.red);
        gl.uniform1f(g.at(p, "uShove"), field.shove);
        gl.uniform1f(g.at(p, "uPx"), px);
        gl.uniform1f(g.at(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(g.at(p, "uHigh"), canvas.height);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      order.forEach((i, j) => {
        for (let q = 0; q < MOVE_FLOATS; q++) moved[j * MOVE_FLOATS + q] = field.move[i * MOVE_FLOATS + q];
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, moveAt);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, moved);
      const rows = (before: boolean) => {
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.useProgram(stalk);
        for (const b of batches) if (b.before === before) {
          gl.bindVertexArray(b.array);
          gl.drawElementsInstanced(gl.TRIANGLES, b.points, gl.UNSIGNED_SHORT, 0, b.count);
        }
      };
      rows(true);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(logo);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rows(false);
      const n = Math.min(MOST_CHAFF, field.chaff.length);
      if (n) {
        for (let i = 0; i < n; i++) {
          const c = field.chaff[i];
          chaffData.set([c.x, c.y, c.size, c.turn, Math.min(1, c.life * (c.soft ? 1.1 : 2)), c.k, c.soft, c.spin], i * 8);
        }
        gl.depthMask(false);
        gl.useProgram(bit);
        gl.bindVertexArray(chaffArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, chaffAt);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, chaffData, 0, n * 8);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => g.dispose(),
  };
}
