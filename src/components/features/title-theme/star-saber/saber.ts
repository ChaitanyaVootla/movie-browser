/** Draws what lies over the words: the lit letters and the cuts in them, the blade and its smear, the hilt, the sparks. */
import { MOST_SPARKS } from "./cuts";
import { meshOf, ribbons, tellTo } from "./gl";
import { buildHilt, HILT_FLOATS } from "./hilt";
import type { StarScene } from "./layout";
import { SMEAR, type Play } from "./play";
import { BLADE_FRAG, BOX_VERT, CUT_VERT, HILT_FRAG, HILT_VERT, INK_CUT_FRAG, LETTER_FRAG, SMEAR_FRAG, SMEAR_VERT, SPARK_FRAG, SPARK_VERT } from "./saber.glsl";

export const SABER_PROGRAMS = [
  [BOX_VERT, LETTER_FRAG],
  [CUT_VERT, INK_CUT_FRAG],
  [SMEAR_VERT, SMEAR_FRAG],
  [BOX_VERT, BLADE_FRAG],
  [HILT_VERT, HILT_FRAG],
  [SPARK_VERT, SPARK_FRAG],
] as const;

/** Places along the blade the smear is made of. */
const ALONG = [0, 0.3, 0.6, 0.85, 1] as const;
const MOST_TRACES = Math.ceil(SMEAR * 240) + 14;
/** px round a line in the letters that its heat colours. */
const AIR = 7;
/** How far the blade's glow reaches, in half widths. */
const REACH = 44;

export interface Saber {
  /** The title's own pixels have come. */
  letters: (logo: HTMLImageElement | null) => void;
  place: (s: StarScene, dpr: number) => void;
  draw: (p: Play) => void;
  dispose: () => void;
}

export function createSaber(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Saber {
  const canvas = gl.canvas;
  const [letters, inkCut, smear, blade, hilt, spark] = programs;
  const [tellLetters, tellCut, tellSmear, tellBlade, tellHilt, tellSpark] = programs.map((p) => tellTo(gl, p));
  const bare = gl.createVertexArray();
  const lines = meshOf(gl, [4, 4]);
  const sheet = meshOf(gl, [4]);
  const body = meshOf(gl, [3, 3, 3]);
  const sparks = meshOf(gl, [4, 4], true);
  const mesh = buildHilt();
  body.fill(mesh, mesh.length);
  body.count = mesh.length / HILT_FLOATS;
  const corners = new Float32Array(8 * 6 * 500);
  let built = "";
  const swept = new Float32Array(MOST_TRACES * (ALONG.length - 1) * 6 * 4);
  const lights = new Float32Array(MOST_SPARKS * 8);
  const logo = gl.createTexture();
  let hasLogo = false;
  let scene: StarScene | null = null;
  let ratio = 1;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, logo);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const p of programs) {
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, "uLogo"), 0);
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);

  /** The sheet of light between the blade's last places. */
  const sweep = (p: Play): number => {
    const { trail, time } = p;
    let o = 0;
    for (let i = Math.max(1, trail.length - MOST_TRACES + 1); i < trail.length; i++) {
      const [a, b] = [trail[i - 1], trail[i]];
      if (Math.hypot(b.bx - a.bx, b.by - a.by) + Math.hypot(b.ax - a.ax, b.ay - a.ay) < 0.02) continue;
      for (let k = 0; k < ALONG.length - 1; k++) {
        const [u, w] = [ALONG[k], ALONG[k + 1]];
        const put = (t: typeof a, v: number) => {
          swept[o++] = t.ax + (t.bx - t.ax) * v;
          swept[o++] = t.ay + (t.by - t.ay) * v;
          swept[o++] = time - t.t;
          swept[o++] = v;
        };
        put(a, u);
        put(b, u);
        put(a, w);
        put(a, w);
        put(b, u);
        put(b, w);
      }
    }
    return o;
  };

  return {
    letters(image) {
      if (!image) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, logo);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      hasLogo = true;
    },
    place(s, dpr) {
      scene = s;
      ratio = dpr;
    },
    draw(p) {
      if (!scene) return;
      const s = scene;
      const { pose, trail } = p;
      const { ink } = s;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const away = Math.sqrt(Math.max(0, 1 - Math.min(1, pose.s) ** 2));
      const near = 900 / (900 + away * s.hilt * 0.5 * pose.z);
      const [mx0, my0] = p.mouth();
      const [mx, my] = [pose.x + (mx0 - pose.x) * near * 0.985, pose.y + (my0 - pose.y) * near * 0.985];
      const [tx, ty] = p.tip(pose, Math.max(0, Math.min(1, p.len)));
      const power = p.power * Math.min(1, p.len * 4);
      const behind = hasLogo ? p.behind : 0;
      const kind = (tell: typeof tellLetters) => {
        tell("uView", s.width, s.height, ratio, canvas.height);
        tell("uInk", ink.left, ink.top, ink.width, ink.height);
        tell("uGlow", power, behind, p.whirl, p.scale);
      };
      const touch = (tell: typeof tellLetters, on: boolean) => tell("uTouch", p.touch.x, p.touch.y, 0, on ? Math.min(1, p.touch.k) : 0);

      gl.bindVertexArray(bare);
      if (hasLogo) {
        gl.useProgram(letters);
        kind(tellLetters);
        tellLetters("uBox", ink.left, ink.top, ink.width, ink.height);
        // A wheel of light shines from its middle.
        const w = p.whirl;
        const [cx, cy] = [pose.x, pose.y];
        tellLetters("uBlade", mx + (cx - 30 - mx) * w, my + (cy - my) * w, tx + (cx + 30 - tx) * w, ty + (cy - ty) * w);
        touch(tellLetters, p.touch.stuff === "ink");
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const cuts = p.marks.cuts.filter((c) => c.stuff === "ink");
        if (cuts.length) {
          const is = `${p.marks.id} ${p.marks.changed.ink} ${p.scale}`;
          if (is !== built) lines.fill(corners, ribbons(cuts, AIR * p.scale, corners));
          built = is;
          gl.useProgram(inkCut);
          kind(tellCut);
          tellCut("uTime", p.time);
          gl.bindVertexArray(lines.vao);
          gl.drawArrays(gl.TRIANGLES, 0, lines.count);
        }
      }

      if (power > 0.003) {
        const used = sweep(p);
        if (used) {
          sheet.fill(swept, used);
          gl.useProgram(smear);
          kind(tellSmear);
          gl.bindVertexArray(sheet.vao);
          gl.drawArrays(gl.TRIANGLES, 0, sheet.count);
        }
      }
      if (power > 0.003 || p.touch.k > 0.01) {
        const half = s.half * pose.z;
        const past = trail[Math.max(0, trail.length - 9)] ?? { ax: mx, ay: my, bx: tx, by: ty };
        const air = half * REACH;
        const [x0, y0] = [Math.min(mx, tx) - air, Math.min(my, ty) - air];
        gl.useProgram(blade);
        kind(tellBlade);
        tellBlade("uBox", x0, y0, Math.abs(mx - tx) + air * 2, Math.abs(my - ty) + air * 2);
        tellBlade("uBlade", mx, my, tx, ty);
        tellBlade("uWide", half, half * (900 / (900 + away * p.reach * 0.8)) * 0.92, p.time % 500, p.scale);
        tellBlade("uPast", past.ax, past.ay, past.bx, past.by);
        touch(tellBlade, true);
        gl.bindVertexArray(bare);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(hilt);
      kind(tellHilt);
      tellHilt("uAt", pose.x, pose.y, s.hilt, pose.z);
      tellHilt("uTurn", Math.cos(pose.th), Math.sin(pose.th), Math.min(1, pose.s), 0.42 + (pose.th - s.rest.angle) * 0.35);
      gl.bindVertexArray(body.vao);
      gl.drawArrays(gl.TRIANGLES, 0, body.count);
      gl.disable(gl.DEPTH_TEST);

      const flying = p.marks.sparks;
      if (flying.length) {
        let o = 0;
        for (const f of flying) {
          lights.set([f.x, f.y, f.vx * 0.02, f.vy * 0.02, (p.time - f.born) / f.life, f.size * Math.max(0.75, p.scale), 0, 0], o);
          o += 8;
        }
        sparks.fill(lights, o);
        gl.useProgram(spark);
        tellSpark("uView", s.width, s.height, ratio, canvas.height);
        gl.bindVertexArray(sparks.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flying.length);
      }
    },
    dispose() {
      gl.deleteTexture(logo);
    },
  };
}
