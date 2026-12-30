/** WebGL2 for what hangs before the wall: the lit letters, the cord, the shade, the glass and the wire. */
import type { Rect } from "../kit";
import { CORD_FRAG, CORD_VERT, GLASS_FRAG, LAMP_FRAG, LAMP_VERT, TITLE_FRAG, TITLE_VERT, WIRE_FRAG, WIRE_VERT } from "./front.glsl";
import { toolsFor } from "./gl";
import { lightOfPower, LOOK_UP, tintOf } from "./glow";
import { lampBody, RING_FLOATS } from "./lathe";
import type { Scene } from "./layout";
import { lampOf, type Play } from "./play";
import { jointOf } from "./swing";

export const FRONT_PROGRAMS = [
  [TITLE_VERT, TITLE_FRAG],
  [CORD_VERT, CORD_FRAG],
  [LAMP_VERT, LAMP_FRAG],
  [LAMP_VERT, GLASS_FRAG],
  [WIRE_VERT, WIRE_FRAG],
] as const;
const [TITLE, CORD, LAMP, GLASS, WIRE] = [0, 1, 2, 3, 4];

export interface FrontStage {
  logo: (image: HTMLImageElement) => void;
  place: (scene: Scene, view: Rect, dpr: number) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}

/** The part of the hero this canvas covers: left of his face, down to just under the title. */
export function frontOf(s: Scene): Rect {
  return { left: 0, top: 0, width: Math.ceil(Math.min(s.width, Math.max(s.ink.left + s.ink.width + 12, s.reach.left + s.reach.width + s.lamp.size * 3))), height: Math.ceil(Math.min(s.height, s.ink.top + s.ink.height + s.lamp.size * 1.6)) };
}

export function createFrontStage(gl: WebGL2RenderingContext, programs: WebGLProgram[]): FrontStage {
  const t = toolsFor(gl, programs);
  const body = lampBody(44);
  const bare = t.array();
  const parts = [body.solid, body.glass].map((data) => {
    const array = t.array();
    t.buffer(data, gl.STATIC_DRAW);
    t.attribute(0, 4, RING_FLOATS, 0, 0);
    t.attribute(1, 2, RING_FLOATS, 4, 0);
    return { array, count: data.length / RING_FLOATS };
  });
  const logo = t.texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  let scene: Scene | null = null;
  let view: Rect = { left: 0, top: 0, width: 1, height: 1 };
  let dpr = 1;
  let has = false;
  return {
    logo(image) {
      t.bind(0, logo);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      has = true;
    },
    place(s, v, ratio) {
      scene = s;
      view = v;
      dpr = ratio;
    },
    draw(p) {
      const s = scene;
      if (!s) return;
      const { swing } = p;
      const [joint, wire, size] = [jointOf(swing), lampOf(p), s.lamp.size];
      const [power, tint] = [lightOfPower(p.power), tintOf(p.power)];
      // By day a cold light comes in from his side.
      const day = 0.3 + 0.7 * p.day;
      const place = (i: number) => {
        t.use(i);
        t.set("uView", view.left, view.top, view.width, view.height);
        t.set("uTint", ...tint);
        t.set("uPower", power);
        t.set("uDayK", day);
        t.set("uJoint", joint.x, joint.y, 0, size);
        t.set("uTurn", swing.yaw.x, LOOK_UP + swing.pitch.x, swing.roll.x, 0);
      };
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(bare);
      if (has) {
        place(TITLE);
        t.unit("uLogo", 0);
        t.set("uBox", s.ink.left, s.ink.top + p.jolt.x * 0.5, s.ink.width, s.ink.height);
        t.set("uLamp", wire.x, wire.y, wire.z, power);
        const [sr, cr] = [Math.sin(swing.roll.x), Math.cos(swing.roll.x)];
        t.set("uAxis", -sr, cr, 0);
        t.set("uStand", s.stand[1]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      place(CORD);
      const { hang } = swing;
      t.set("uFrom", hang.x, hang.y - hang.cord, swing.bow.x, size * 0.036 + 0.35);
      t.set("uTo", joint.x, joint.y, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 82);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      place(LAMP);
      gl.bindVertexArray(parts[0].array);
      gl.drawArrays(gl.TRIANGLES, 0, parts[0].count);
      gl.depthMask(false);
      place(GLASS);
      gl.bindVertexArray(parts[1].array);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.drawArrays(gl.TRIANGLES, 0, parts[1].count);
      gl.cullFace(gl.BACK);
      gl.drawArrays(gl.TRIANGLES, 0, parts[1].count);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(bare);
      place(WIRE);
      t.set("uSpread", 4.4);
      t.set("uSharp", 0.7 / (size * dpr));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
    },
    dispose: t.dispose,
  };
}
