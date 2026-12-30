/** Hatch light: puts ground, lid, roots, leaves, ferns, light, letters and dust on the canvas. */
import { glTools } from "../corn-rows/gl-tools";
import type { View } from "../corn-rows/run-own";
import { bakeRoom, TILE } from "../kit/surface/bake";
import { frondMesh, woodMesh, type Mesh } from "../wet-moss/meshes";
import type { Floor } from "./floor";
import { BEAM_FRAG, DUST_FRAG, DUST_VERT, FROND_FRAG, FROND_VERT, GROUND_FRAG, LEAF_FRAG, LEAF_VERT, LOGO_FRAG, LOGO_VERT, ROOT_FRAG, ROOT_VERT, SCREEN_VERT } from "./hatch.glsl";
import { COVER, type Frond, type HatchScene } from "./layout";

export const PROGRAMS = [[SCREEN_VERT, GROUND_FRAG], [ROOT_VERT, ROOT_FRAG], [LEAF_VERT, LEAF_FRAG], [FROND_VERT, FROND_FRAG], [SCREEN_VERT, BEAM_FRAG], [LOGO_VERT, LOGO_FRAG], [DUST_VERT, DUST_FRAG]] as const;
const UNITS = { uRoom: 0, uStill: 1, uLogo: 2, uRelief: 3, uCover: 4 };
const [MOST_LEAVES, MOST_DUST] = [720, 180];

/** A leaf: share along, side -1 to 1. */
function leafMesh(): Mesh {
  const [points, order]: [number[], number[]] = [[], []];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    for (const side of [-1, 0, 1]) points.push(i / n, side);
    const o = i * 3 - 3;
    if (i) order.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4);
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

export function hatchView(gl: WebGL2RenderingContext, programs: WebGLProgram[], canvas: HTMLCanvasElement): View<HatchScene, Floor> {
  const [ground, root, leaf, frond, beam, logo, dust] = programs;
  const g = glTools(gl);
  g.samplers(programs, UNITS);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const plain = g.array();
  const rows = (most: number) => {
    const data = new Float32Array(most * 8);
    return { data, at: g.buffer(gl.ARRAY_BUFFER, data.byteLength, true) };
  };
  const eight = (from: number) => {
    g.attribute(from, 4, 32, 0, 1);
    g.attribute(from + 1, 4, 32, 16, 1);
  };
  const dustArray = g.array();
  const dusts = rows(MOST_DUST);
  eight(0);
  const leafArray = g.array();
  const oneLeaf = leafMesh();
  g.buffer(gl.ARRAY_BUFFER, oneLeaf.points);
  g.attribute(0, 2, 8, 0);
  const leaves = rows(MOST_LEAVES);
  eight(1);
  g.buffer(gl.ELEMENT_ARRAY_BUFFER, oneLeaf.order);
  gl.bindVertexArray(null);

  let scene: HatchScene | null = null;
  let px = 1;
  let woods: { array: WebGLVertexArrayObject | null; points: number }[] = [];
  let ferns: { array: WebGLVertexArrayObject | null; points: number; count: number }[] = [];
  const order: number[] = [];

  const fernBatch = (list: Frond[]) => {
    const mesh = frondMesh();
    const array = g.array();
    g.buffer(gl.ARRAY_BUFFER, mesh.points);
    g.attribute(0, 4, 16, 0);
    g.buffer(gl.ARRAY_BUFFER, new Float32Array(list.flatMap((q) => [q.x, q.y, q.long, q.angle, q.curl, q.seed, q.dark, 0])));
    eight(1);
    g.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order);
    gl.bindVertexArray(null);
    return { array, points: mesh.order.length, count: list.length };
  };
  const drawFerns = (b: (typeof ferns)[number] | undefined) => {
    if (!b?.count) return;
    gl.useProgram(frond);
    gl.bindVertexArray(b.array);
    gl.drawElementsInstanced(gl.TRIANGLES, b.points, gl.UNSIGNED_SHORT, 0, b.count);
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
    scene(s, ratio, floor) {
      scene = s;
      px = ratio;
      const room = bakeRoom(s.width, s.height, s.texts, s.people);
      g.texture(UNITS.uRoom);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      woods = floor.roots.map(({ line }) => {
        const mesh = woodMesh(line);
        const array = g.array();
        g.buffer(gl.ARRAY_BUFFER, mesh.points);
        for (let i = 0; i < 3; i++) g.attribute(i, 3, 36, i * 12);
        g.buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order);
        gl.bindVertexArray(null);
        return { array, points: mesh.order.length };
      });
      ferns = [fernBatch(floor.fronds.filter((q) => q.dark >= 0.9)), fernBatch(floor.fronds.filter((q) => q.dark < 0.9))];
      order.length = 0;
      floor.leaves.slice(0, MOST_LEAVES).forEach((_, i) => order.push(i));
    },
    draw(floor) {
      const s = scene;
      if (!s) return;
      g.texture(UNITS.uCover);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, COVER, COVER, 0, gl.RED, gl.FLOAT, floor.cover);
      const { ring } = floor;
      for (const p of programs) {
        gl.useProgram(p);
        gl.uniform2f(g.at(p, "uSize"), s.width, s.height);
        gl.uniform4f(g.at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(g.at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform3f(g.at(p, "uView"), s.horizon, s.eye, s.far);
        gl.uniform3f(g.at(p, "uLid"), s.lid.x, s.lid.y, s.lid.r);
        gl.uniform4f(g.at(p, "uRing"), ring.x, ring.z, ring.r, ring.much);
        gl.uniform1f(g.at(p, "uAir"), floor.air);
        gl.uniform1f(g.at(p, "uPx"), px);
        gl.uniform1f(g.at(p, "uPhone"), s.phone ? 1 : 0);
        gl.uniform1f(g.at(p, "uHigh"), canvas.height);
        gl.uniform1f(g.at(p, "uGround"), s.ground);
        gl.uniform1f(g.at(p, "uLamp"), floor.lamp);
        gl.uniform1f(g.at(p, "uPass"), floor.pass);
        gl.uniform1f(g.at(p, "uShake"), floor.shake);
        gl.uniform1f(g.at(p, "uGust"), floor.gust);
        gl.uniform1f(g.at(p, "uShade"), 0);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(ground);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drawFerns(ferns[0]);

      gl.useProgram(root);
      for (const shade of [1, 0]) {
        gl.uniform1f(g.at(root, "uShade"), shade);
        for (const w of woods) {
          gl.bindVertexArray(w.array);
          gl.drawElements(gl.TRIANGLES, w.points, gl.UNSIGNED_SHORT, 0);
        }
      }

      order.sort((a, b) => floor.leaves[b].z - floor.leaves[a].z);
      order.forEach((i, n) => {
        const l = floor.leaves[i];
        leaves.data.set([l.x, l.z, l.h, l.size, l.yaw, l.pitch, l.roll, l.tone], n * 8);
      });
      gl.useProgram(leaf);
      gl.bindVertexArray(leafArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, leaves.at);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, leaves.data, 0, order.length * 8);
      for (const shade of [1, 0]) {
        gl.uniform1f(g.at(leaf, "uShade"), shade);
        gl.drawElementsInstanced(gl.TRIANGLES, oneLeaf.order.length, gl.UNSIGNED_SHORT, 0, order.length);
      }
      drawFerns(ferns[1]);

      if (floor.lamp > 0) {
        gl.useProgram(beam);
        gl.bindVertexArray(plain);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // Under the letters: dust never dirties them.
      const n = Math.min(MOST_DUST, floor.dust.length);
      for (let i = 0; i < n; i++) {
        const d = floor.dust[i];
        dusts.data.set([d.x, d.y, d.size, 0, Math.min(1, d.life * 2.4), d.crumb, 0, 0], i * 8);
      }
      if (n) {
        gl.useProgram(dust);
        gl.bindVertexArray(dustArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, dusts.at);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, dusts.data, 0, n * 8);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
      gl.useProgram(logo);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
    dispose: () => g.dispose(),
  };
}
