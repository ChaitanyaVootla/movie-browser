/** Draws what lies over the words: the lit letters, the lines in the wall, the two blades and their smear, the hilt, the sparks. */
import { fadeIn, heroLogoElement, loadReadableCopy, propDpr, sizeGlCanvas, whenLinked } from "../kit";
import { MOST_SPARKS } from "./cuts";
import { meshOf, ribbons, tellTo } from "./gl";
import { buildHilt, HILT_FLOATS } from "./hilt";
import { BLADE_FRAG, BOX_VERT, CUT_FRAG, CUT_VERT, HILT_FRAG, HILT_VERT, LETTER_FRAG, SMEAR_FRAG, SMEAR_VERT, SPARK_FRAG, SPARK_VERT } from "./saber.glsl";
import { SMEAR, type Staff } from "./staff";

const PROGRAMS = [
  [BOX_VERT, LETTER_FRAG],
  [CUT_VERT, CUT_FRAG],
  [SMEAR_VERT, SMEAR_FRAG],
  [BOX_VERT, BLADE_FRAG],
  [HILT_VERT, HILT_FRAG],
  [SPARK_VERT, SPARK_FRAG],
] as const;
const ATTRS: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };

/** Places along a blade the smear is made of. */
const ALONG = [0, 0.3, 0.6, 0.85, 1] as const;
const MOST_TRACES = Math.ceil(SMEAR * 240) + 26;
/** px round a line that its heat colours. */
const AIR = 15;
/** How far a blade's glow reaches, in half widths. */
const REACH = 44;

interface Painter {
  letters: (logo: HTMLImageElement) => void;
  draw: (p: Staff, ratio: number) => void;
  dispose: () => void;
}

function createPainter(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Painter {
  const { canvas } = gl;
  const [letters, cut, smear, blade, hilt, spark] = programs;
  const [tellLetters, tellCut, tellSmear, tellBlade, tellHilt, tellSpark] = programs.map((p) => tellTo(gl, p));
  const bare = gl.createVertexArray();
  const lines = meshOf(gl, [4, 4]);
  const sheet = meshOf(gl, [4]);
  const body = meshOf(gl, [3, 3, 3]);
  const sparks = meshOf(gl, [4, 4], true);
  const mesh = buildHilt();
  body.fill(mesh, mesh.length);
  body.count = mesh.length / HILT_FLOATS;
  const corners = new Float32Array(8 * 6 * 1200);
  const swept = new Float32Array(MOST_TRACES * 2 * (ALONG.length - 1) * 6 * 4);
  const lights = new Float32Array(MOST_SPARKS * 8);
  const logo = gl.createTexture();
  let hasLogo = false;
  let built = "";
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, logo);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const p of programs) {
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, "uLogo"), 0);
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);

  /** The sheets of light between the blades' last places. */
  const sweep = ({ trail, time }: Staff): number => {
    let o = 0;
    for (let i = Math.max(1, trail.length - MOST_TRACES + 1); i < trail.length; i++) {
      const [a, b] = [trail[i - 1], trail[i]];
      for (const at of [0, 4]) {
        if (Math.abs(b.at[at + 2] - a.at[at + 2]) + Math.abs(b.at[at + 3] - a.at[at + 3]) + Math.abs(b.at[at] - a.at[at]) < 0.03) continue;
        const put = (r: typeof a, v: number) => {
          swept[o++] = r.at[at] + (r.at[at + 2] - r.at[at]) * v;
          swept[o++] = r.at[at + 1] + (r.at[at + 3] - r.at[at + 1]) * v;
          swept[o++] = time - r.t;
          swept[o++] = v;
        };
        for (let k = 0; k < ALONG.length - 1; k++) {
          const [u, w] = [ALONG[k], ALONG[k + 1]];
          put(a, u);
          put(b, u);
          put(a, w);
          put(a, w);
          put(b, u);
          put(b, w);
        }
      }
    }
    return o;
  };

  return {
    letters(image) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, logo);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      hasLogo = true;
    },
    draw(p, ratio) {
      const { scene: s, pose, trail } = p;
      const { ink } = s;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const kind = (tell: typeof tellLetters) => {
        tell("uView", s.width, s.height, ratio, canvas.height);
        tell("uInk", ink.left, ink.top, ink.width, ink.height);
        tell("uGlow", 1, p.whirl, s.scale, s.scale);
      };
      const ends = ([1, -1] as const).map((e) => ({ mouth: p.mouth(e), tip: p.shown(e) }));
      gl.bindVertexArray(bare);
      if (hasLogo) {
        gl.useProgram(letters);
        kind(tellLetters);
        tellLetters("uBox", ink.left, ink.top, ink.width, ink.height);
        tellLetters("uBlade", ...ends[0].tip, ...ends[1].tip);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const { cuts } = p.marks;
      if (cuts.length) {
        const is = `${p.marks.id} ${p.marks.changed.steel}`;
        if (is !== built) lines.fill(corners, ribbons(cuts, AIR, corners));
        built = is;
        gl.useProgram(cut);
        kind(tellCut);
        tellCut("uTime", p.time);
        gl.bindVertexArray(lines.vao);
        gl.drawArrays(gl.TRIANGLES, 0, lines.count);
      }
      const used = sweep(p);
      if (used) {
        sheet.fill(swept, used);
        gl.useProgram(smear);
        kind(tellSmear);
        gl.bindVertexArray(sheet.vao);
        gl.drawArrays(gl.TRIANGLES, 0, sheet.count);
      }
      const wide = s.half * Math.max(0.72, pose.z);
      const air = wide * REACH;
      gl.useProgram(blade);
      kind(tellBlade);
      gl.bindVertexArray(bare);
      ends.forEach(({ mouth: [mx, my], tip: [tx, ty] }, i) => {
        const past = trail[Math.max(0, trail.length - 9)]?.at.slice(i * 4, i * 4 + 4) ?? [mx, my, tx, ty];
        tellBlade("uBox", Math.min(mx, tx) - air, Math.min(my, ty) - air, Math.abs(mx - tx) + air * 2, Math.abs(my - ty) + air * 2);
        tellBlade("uBlade", mx, my, tx, ty);
        tellBlade("uWide", wide, wide * 0.92, (p.time + i * 40) % 500, s.scale);
        tellBlade("uPast", past[0], past[1], past[2], past[3]);
        tellBlade("uTouch", p.touch.x, p.touch.y, 0, i ? 0 : Math.min(1, p.touch.k));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });

      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(hilt);
      kind(tellHilt);
      tellHilt("uAt", pose.x, pose.y, s.hilt, pose.z);
      tellHilt("uTurn", Math.cos(pose.th), Math.sin(pose.th), Math.min(1, pose.s) * p.away, 0.5 + Math.sin(pose.th - s.rest.angle) * 0.5);
      gl.bindVertexArray(body.vao);
      gl.drawArrays(gl.TRIANGLES, 0, body.count);
      gl.disable(gl.DEPTH_TEST);

      const flying = p.marks.sparks;
      if (!flying.length) return;
      flying.forEach((f, i) => lights.set([f.x, f.y, f.vx * 0.02, f.vy * 0.02, (p.time - f.born) / f.life, f.size * Math.max(0.75, s.scale), 0, 0], i * 8));
      sparks.fill(lights, flying.length * 8);
      gl.useProgram(spark);
      tellSpark("uView", s.width, s.height, ratio, canvas.height);
      gl.bindVertexArray(sparks.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flying.length);
    },
    dispose() {
      gl.deleteTexture(logo);
    },
  };
}

/** The one saber on the page: the layer mounts it, the wall's play opens and draws it. */
class Saber {
  private canvas: HTMLCanvasElement | null = null;
  private painter: Painter | null = null;
  private logo: HTMLImageElement | null = null;
  private staff: Staff | null = null;
  private ratio = 1;

  mount(canvas: HTMLCanvasElement, section: HTMLElement): () => void {
    this.canvas = canvas;
    canvas.style.opacity = "0";
    let gone = false;
    const at = (e: PointerEvent) => {
      const { staff } = this;
      if (!staff || e.pointerType === "touch") return;
      const r = section.getBoundingClientRect();
      const [x, y] = [e.clientX - r.left, e.clientY - r.top];
      if (y < 0 || y > staff.scene.height) staff.leave();
      else staff.hover(x, y);
    };
    const off = () => this.staff?.leave();
    window.addEventListener("pointermove", at, { passive: true });
    document.documentElement.addEventListener("pointerleave", off);
    const unlink = whenLinked(canvas, ATTRS, PROGRAMS, "red-blade", (gl, ...programs) => {
      this.painter = createPainter(gl, programs);
      if (this.logo) this.painter.letters(this.logo);
      this.show();
      return () => {
        this.painter?.dispose();
        this.painter = null;
      };
    });
    const el = heroLogoElement(section);
    if (el instanceof HTMLImageElement) {
      void loadReadableCopy(el, "red-blade").then((image) => {
        if (gone || !image) return;
        this.logo = image;
        this.painter?.letters(image);
        this.show();
      });
    }
    return () => {
      gone = true;
      unlink();
      window.removeEventListener("pointermove", at);
      document.documentElement.removeEventListener("pointerleave", off);
      if (this.canvas === canvas) this.canvas = this.staff = this.logo = null;
    };
  }
  open(staff: Staff): void {
    if (!this.canvas) return;
    this.staff = staff;
    this.ratio = sizeGlCanvas(this.canvas, staff.scene.width, staff.scene.height, propDpr(0), 2_600_000);
    this.show();
  }
  draw(): void {
    if (this.staff) this.painter?.draw(this.staff, this.ratio);
  }
  private show(): void {
    const { canvas } = this;
    if (!canvas || !this.painter || !this.staff) return;
    this.draw();
    if (canvas.style.opacity !== "0") return;
    canvas.style.opacity = "";
    fadeIn(canvas);
  }
}
export const saber = new Saber();
