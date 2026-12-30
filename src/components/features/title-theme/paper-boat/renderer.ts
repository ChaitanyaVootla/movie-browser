/** Draws the evening on one canvas: lamp and rain, the water with what it mirrors, the paper, the small things. Knows nothing of why anything moves. */
import type { Brook } from "./brook";
import { eddyNow, MOST_EDDIES } from "./current";
import { DROPS_FRAGMENT, DROPS_VERTEX, KIND } from "./drops.glsl";
import { BOAT, CORNERS, foldSheet, MESH_STRIDE, sheetMesh } from "./fold";
import { PAPER_FRAGMENT, PAPER_VERTEX } from "./paper.glsl";
import { PAPERS } from "./papers";
import { floatAt, MOST_DROPS, type Play } from "./play";
import { poseOf, type Pose } from "./pose";
import { RAIN_FRAGMENT } from "./rain.glsl";
import type { Pool } from "./waves";
import { FULL_VERT } from "./scene.glsl";
import { MARKS_HEIGHT, MARKS_WIDTH, NOISE_SIDE, paintMarks, rippleTexture } from "./textures";
import { WATER_FRAGMENT } from "./water.glsl";
import { bankY, ground } from "./brook";
import { between, createRng, type Rect } from "../kit";

export const PROGRAMS = [
  [FULL_VERT, RAIN_FRAGMENT],
  [FULL_VERT, WATER_FRAGMENT],
  [PAPER_VERTEX, PAPER_FRAGMENT],
  [DROPS_VERTEX, DROPS_FRAGMENT],
] as const;

export interface Pictures {
  /** The title as it is on the page, and where it is drawn. */
  logo: { image: HTMLImageElement; box: Rect } | null;
  /** The people's mask and a small soft copy of the photograph. */
  figures: { data: Uint8Array; w: number; h: number } | null;
  photo: { data: Uint8Array; w: number; h: number } | null;
}
export interface Renderer {
  /** After a new layout. */
  place: (b: Brook, dpr: number) => void;
  show: (p: Pictures) => void;
  draw: (p: Play) => void;
  dispose: () => void;
}

/** Where rain meets the water near enough to be seen, x and d of each spot, its own clock and its beat. */
function rainSpots(b: Brook): Float32Array {
  const rng = createRng(77);
  const n = b.phone ? 26 : 84;
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = b.width * ((i + rng()) / n);
    const top = b.cam.y + (b.cam.rise * b.cam.reach) / (b.cam.reach - b.far * 0.55);
    const at = ground(b, x, between(rng, top, bankY(b, x) - (b.phone ? 4 : 14)));
    out.set([at.x, at.d, rng(), between(rng, 1.4, 2.7)], i * 4);
  }
  return out;
}

type Uniforms = Map<string, WebGLUniformLocation | null>;

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer {
  const where = programs.map((): Uniforms => new Map());
  let now = 0;
  const select = (i: number) => {
    now = i;
    gl.useProgram(programs[i]);
  };
  const loc = (name: string) => {
    const known = where[now].get(name);
    if (known !== undefined) return known;
    const l = gl.getUniformLocation(programs[now], name);
    where[now].set(name, l);
    return l;
  };
  const set = (name: string, ...v: number[]) => {
    const l = loc(name);
    if (!l) return;
    if (v.length === 1) gl.uniform1f(l, v[0]);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };

  const UNIT = { uLogo: 0, uFigures: 1, uNoise: 2, uWave: 3, uMirror: 4, uPhoto: 5, uMarks: 6 } as const;
  const textures: WebGLTexture[] = [];
  const texture = (unit: number, wrap: number, min: number) => {
    const t = gl.createTexture();
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const EMPTY = new Uint8Array(4);
  const onUnit = (unit: number) => gl.activeTexture(gl.TEXTURE0 + unit);
  for (const unit of [UNIT.uLogo, UNIT.uFigures, UNIT.uPhoto]) {
    texture(unit, gl.CLAMP_TO_EDGE, unit === UNIT.uLogo ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, EMPTY);
  }
  texture(UNIT.uNoise, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE_SIDE, NOISE_SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, rippleTexture());
  gl.generateMipmap(gl.TEXTURE_2D);
  texture(UNIT.uWave, gl.CLAMP_TO_EDGE, gl.LINEAR);
  texture(UNIT.uMarks, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  const marks = paintMarks();
  if (marks) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MARKS_WIDTH, MARKS_HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, marks);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, EMPTY);
  gl.generateMipmap(gl.TEXTURE_2D);
  const mirror = texture(UNIT.uMirror, gl.CLAMP_TO_EDGE, gl.LINEAR);
  const mirrorDepth = gl.createRenderbuffer();
  const mirrorBox = gl.createFramebuffer();
  const mirrorSize = { w: 0, h: 0 };

  const buffers: WebGLBuffer[] = [];
  const buffer = (data: Float32Array | number, usage: number) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    else gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  };
  const arrays: WebGLVertexArrayObject[] = [];
  const array = () => {
    const a = gl.createVertexArray();
    arrays.push(a);
    gl.bindVertexArray(a);
    return a;
  };
  const attribute = (i: number, size: number, stride: number, offset: number, each = 0) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(i, each);
  };
  const mesh = sheetMesh(5);
  const sheet = array();
  buffer(mesh, gl.STATIC_DRAW);
  attribute(0, 3, MESH_STRIDE, 0);
  attribute(1, 3, MESH_STRIDE, 3);
  attribute(2, 4, MESH_STRIDE, 6);
  const spotsArray = array();
  const spots = buffer(16, gl.STATIC_DRAW);
  attribute(0, 4, 4, 0, 1);
  const sprayArray = array();
  const spray = buffer(MOST_DROPS * 32, gl.DYNAMIC_DRAW);
  attribute(0, 4, 8, 0, 1);
  attribute(1, 4, 8, 4, 1);
  const MOST_FLOATING = 32;
  const floatArray = array();
  const floating = buffer(MOST_FLOATING * 32, gl.DYNAMIC_DRAW);
  attribute(0, 4, 8, 0, 1);
  attribute(1, 4, 8, 4, 1);
  const bare = array();
  const floats = new Float32Array(MOST_FLOATING * 8);

  programs.forEach((_, i) => {
    select(i);
    for (const [name, unit] of Object.entries(UNIT)) {
      const l = loc(name);
      if (l) gl.uniform1i(l, unit);
    }
  });

  let brook: Brook | null = null;
  let dpr = 1;
  let spotCount = 0;
  let waveKey = "";
  let sentPool: Pool | null = null;
  let sentTurn = -1;
  const corners = new Float32Array(CORNERS * 3);
  const finished = foldSheet(BOAT, new Float32Array(CORNERS * 3));
  let poses: Pose[] = [];
  const eddies = new Float32Array(MOST_EDDIES * 4);
  const legs = new Float32Array(16);

  /** What every program needs of a layout. */
  const fixed = (b: Brook) => {
    const u = b.unit / 104;
    const bank = [b.bank.text, b.bank.from, b.bank.to, b.bank.end];
    programs.forEach((_, i) => {
      select(i);
      set("uCam", b.cam.x, b.cam.y, b.cam.rise, b.cam.reach);
      set("uView", b.width, b.height);
      set("uDpr", dpr);
      set("uUnit", b.unit);
      set("uFoot", b.foot);
      set("uLamp", b.lamp.x, b.lamp.y, b.lamp.r);
      set("uBank", ...bank);
      set("uLane", b.lane.a, b.lane.b, b.lane.from, b.lane.to);
      set("uSpeed", b.speed);
      set("uFar", b.far);
      set("uSlant", -0.07);
      set("uGround", b.foot);
      set("uDry", b.ink.left, b.ink.top - 10 * u, b.bank.from, b.phone ? b.height : b.height);
      const pic = b.picture;
      set("uPic", pic ? pic.x : 0, pic ? pic.y : 0, pic ? 1280 * pic.scale : 0, pic ? 720 * pic.scale : 0);
    });
  };

  const paper = (p: Play, flip: 1 | -1) => {
    select(2);
    gl.bindVertexArray(sheet);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    const { pool } = p.water;
    set("uTime", p.water.time);
    set("uFlip", flip);
    set("uGrid", pool.x0, pool.d0, 1 / ((pool.nx - 1) * pool.cell), 1 / ((pool.nd - 1) * pool.cell));
    set("uLight", 1, 1, 1);
    p.boats.forEach((b, i) => {
      const pose = poses[i];
      const own = PAPERS[b.paper] ?? PAPERS[0];
      gl.uniform3fv(loc("uP"), pose.folds === BOAT ? finished : foldSheet(pose.folds, corners));
      gl.uniformMatrix3fv(loc("uTurn"), false, pose.turn);
      set("uAt", ...pose.at);
      set("uSize", b.unit);
      set("uSoft", ...pose.soft);
      set("uLift", ...pose.lift);
      set("uWet", b.wet);
      set("uStyle", own.style);
      set("uPaper", ...own.paper);
      set("uInkTone", ...own.ink);
      set("uLines", own.lines);
      // Depth first: a part that is not seen (under water) still hides the parts behind it.
      gl.colorMask(false, false, false, false);
      gl.depthFunc(gl.LESS);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / MESH_STRIDE);
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.EQUAL);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / MESH_STRIDE);
    });
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);
  };
  const small = (kind: number, vao: WebGLVertexArrayObject, count: number, from = 0) => {
    if (count <= 0) return;
    gl.bindVertexArray(vao);
    gl.uniform1i(loc("uKind"), kind);
    if (from > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, floating);
      attribute(0, 4, 8, from * 8, 1);
      attribute(1, 4, 8, from * 8 + 4, 1);
    }
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    if (from > 0) {
      attribute(0, 4, 8, 0, 1);
      attribute(1, 4, 8, 4, 1);
    }
  };
  const uploadWaves = (p: Play) => {
    const { pool } = p.water;
    if (pool === sentPool && pool.turn === sentTurn) return;
    const key = `${pool.nx}x${pool.nd}`;
    onUnit(UNIT.uWave);
    if (key !== waveKey) {
      waveKey = key;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, pool.nx, pool.nd, 0, gl.RED, gl.FLOAT, pool.h);
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pool.nx, pool.nd, gl.RED, gl.FLOAT, pool.h);
    sentPool = pool;
    sentTurn = pool.turn;
  };

  return {
    place(b, ratio) {
      brook = b;
      dpr = ratio;
      const data = rainSpots(b);
      spotCount = data.length / 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, spots);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const [w, h] = [Math.max(2, Math.round(b.width * 0.6)), Math.max(2, Math.round(b.height * 0.6))];
      if (w !== mirrorSize.w || h !== mirrorSize.h) {
        Object.assign(mirrorSize, { w, h });
        onUnit(UNIT.uMirror);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorBox);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      fixed(b);
    },
    show({ logo, figures, photo }) {
      if (logo) {
        onUnit(UNIT.uLogo);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo.image);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      for (const [unit, pic] of [[UNIT.uFigures, figures], [UNIT.uPhoto, photo]] as const) {
        if (!pic) continue;
        onUnit(unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pic.w, pic.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pic.data);
      }
      programs.forEach((_, i) => {
        select(i);
        set("uHasLogo", logo ? 1 : 0);
        if (logo) set("uInk", logo.box.left, logo.box.top, logo.box.width, logo.box.height);
        else set("uInk", 0, 0, 1, 1);
      });
    },
    draw(p) {
      const b = brook;
      if (!b) return;
      const { time, pool, current } = p.water;
      uploadWaves(p);
      poses = p.boats.map(poseOf);
      // The boats upside down, for the water to mirror.
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorBox);
      gl.viewport(0, 0, mirrorSize.w, mirrorSize.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      if (p.boats.length) paper(p, -1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      select(1);
      gl.bindVertexArray(bare);
      set("uTime", time);
      set("uRain", p.rain.now);
      set("uGrid", pool.x0, pool.d0, 1 / ((pool.nx - 1) * pool.cell), 1 / ((pool.nd - 1) * pool.cell));
      set("uCell", 1 / (pool.nx - 1), 1 / (pool.nd - 1));
      eddies.fill(0);
      [current.pocket, ...current.eddies].slice(0, MOST_EDDIES).forEach((e, i) => eddies.set([e.x, e.d, eddyNow(e), e.r], i * 4));
      gl.uniform4fv(loc("uEddies[0]"), eddies);
      legs.fill(0);
      current.legs.slice(0, 4).forEach((l, i) => legs.set([l.x, l.r], i * 4));
      gl.uniform4fv(loc("uLegs[0]"), legs);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      select(3);
      set("uTime", time);
      set("uRain", p.rain.now);
      const leaves = Math.min(p.leaves.length, MOST_FLOATING);
      const bubbles = Math.min(p.bubbles.length, MOST_FLOATING - leaves);
      for (let i = 0; i < leaves; i++) {
        const l = p.leaves[i];
        floats.set([l.x, l.d, l.turn, l.size, floatAt(p, l.x, l.d) + 0.6, l.curl, l.tone, 0], i * 8);
      }
      for (let i = 0; i < bubbles; i++) {
        const q = p.bubbles[i];
        const grown = Math.min(1, Math.max(0, q.age) / 0.25);
        floats.set([q.x, q.d, q.r * grown, Math.max(0, 1 - (q.life - q.age) / 0.08), floatAt(p, q.x, q.d), 0, 0, 0], (leaves + i) * 8);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, floating);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, floats, 0, (leaves + bubbles) * 8);
      if (p.spray.fresh) {
        p.spray.fresh = false;
        gl.bindBuffer(gl.ARRAY_BUFFER, spray);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.spray.data);
      }
      const flying = time < p.spray.until + 0.8;
      small(KIND.ring, spotsArray, spotCount);
      if (flying) small(KIND.dropRing, sprayArray, MOST_DROPS);
      small(KIND.leaf, floatArray, leaves);
      small(KIND.bubble, floatArray, bubbles, leaves);
      if (p.boats.length) paper(p, 1);
      select(3);
      if (flying) small(KIND.drop, sprayArray, MOST_DROPS);
      small(KIND.streak, spotsArray, spotCount);

      select(0);
      gl.bindVertexArray(bare);
      set("uTime", time);
      set("uRain", p.rain.now);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      gl.deleteFramebuffer(mirrorBox);
      gl.deleteRenderbuffer(mirrorDepth);
    },
  };
}
