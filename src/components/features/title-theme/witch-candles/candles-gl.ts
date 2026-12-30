/** WebGL2 host: bakes the wax once per size, then puts wax, flames, fog, smoke and feathers together. */
import { AIR_FRAG, FEATHER_FRAG, FEATHER_VERT, FULL_VERT, SMOKE_FRAG, SMOKE_VERT } from "./air.glsl";
import { CANDLES, FLAME, SPAN, type Group } from "./layout";
import type { Rite } from "./motion";
import { WAX_FRAG } from "./wax.glsl";

export interface CandlesGl {
  /** New size: `width` x `height` css px at `dpr`, the group in it. */
  lay: (width: number, height: number, dpr: number, group: Group) => void;
  draw: (rite: Rite, time: number) => void;
  readonly ready: boolean;
  dispose: () => void;
}
const THREADS = 72, STEPS = 60, PLUMES = 40, EACH = 10;

export function createCandlesGl(canvas: HTMLCanvasElement, look: HTMLCanvasElement, onReady: () => void): CandlesGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const build = (vert: string, frag: string) => {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    const where = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
      return where.get(name) ?? null;
    };
    return { program, at };
  };
  const wax = build(FULL_VERT, WAX_FRAG), air = build(FULL_VERT, AIR_FRAG), smoke = build(SMOKE_VERT, SMOKE_FRAG), down = build(FEATHER_VERT, FEATHER_FRAG);
  const all = [wax, air, smoke, down];
  const empty = gl.createVertexArray(), birds = gl.createVertexArray(), places = gl.createBuffer(), frame = gl.createFramebuffer();
  const baked = [0, 1, 2].map(() => gl.createTexture()), painted = gl.createTexture();
  const data = new Float32Array(PLUMES * EACH);
  let lost = false, ready = false, poll = 0;
  let size: { width: number; height: number; dpr: number; group: Group; box: number[] } | null = null;
  const smooth = () => {
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  gl.bindTexture(gl.TEXTURE_2D, painted);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, look);
  smooth();
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.bindVertexArray(birds);
  gl.bindBuffer(gl.ARRAY_BUFFER, places);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([slot, n, from]) => {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, n, gl.FLOAT, false, EACH * 4, from);
    gl.vertexAttribDivisor(slot, 1);
  });
  gl.bindVertexArray(null);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const bake = () => {
    if (!size) return;
    const { dpr, group } = size, u = group.unit;
    // The wax and stone with a little room, on whole pixels.
    const left = Math.floor((group.x - (SPAN.left + 0.1) * u) * dpr), top = Math.floor((group.y - (SPAN.up - FLAME + 0.04) * u) * dpr);
    const w = Math.ceil((SPAN.left + SPAN.right + 0.2) * u * dpr), h = Math.ceil((SPAN.up - FLAME + SPAN.down + 0.1) * u * dpr);
    size.box = [left / dpr, top / dpr, w / dpr, h / dpr];
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(wax.program);
    gl.bindVertexArray(empty);
    gl.uniform1f(wax.at("uTime"), 0);
    gl.uniform3f(wax.at("uView"), u * dpr, group.x * dpr - left, h - (group.y * dpr - top));
    gl.uniform4fv(wax.at("uCandle"), CANDLES.flatMap((c) => [c.x, c.z, c.r, c.h]));
    baked.forEach((t, part) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      smooth();
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.uniform1i(wax.at("uPart"), part);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const check = () => {
    if (lost) return;
    if (parallel && all.some((p) => !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 60);
      return;
    }
    for (const p of all)
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
          console.error(`candle shader: ${gl.getProgramInfoLog(p.program)}`);
        }
        lost = true;
        return;
      }
    ready = true;
    // Each once now, so the first puff of smoke does not wait for its program.
    for (const p of all) gl.useProgram(p.program);
    bake();
    onReady();
  };
  poll = window.setTimeout(check, 60);

  return {
    get ready() {
      return ready;
    },
    lay(width, height, dpr, group) {
      size = { width, height, dpr, group, box: [0, 0, 1, 1] };
      if (ready && !lost) bake();
    },
    draw(rite, time) {
      if (lost || !ready || !size) return;
      const { width, height, dpr, group, box } = size;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(air.program);
      gl.bindVertexArray(empty);
      ["uMoon", "uLight", "uMore"].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, baked[i]);
        gl.uniform1i(air.at(name), i);
      });
      gl.uniform2f(air.at("uPage"), width, height);
      gl.uniform1f(air.at("uDpr"), dpr);
      gl.uniform1f(air.at("uTime"), time);
      gl.uniform1f(air.at("uUnit"), group.unit);
      gl.uniform2f(air.at("uMid"), group.x, group.y);
      gl.uniform1f(air.at("uFog"), group.fog);
      gl.uniform4f(air.at("uBox"), box[0], box[1], box[2], box[3]);
      gl.uniform2fv(air.at("uWick"), group.wicks.flatMap((w) => [w.x, w.y]));
      gl.uniform4fv(air.at("uFlame"), rite.flames.flatMap(({ size: s, lean }) => {
        const wild = Math.min(1, Math.max(0, s.x - 1.15) * 0.8);
        return [FLAME * s.x, 0.031 * Math.min(1.7, s.x ** 0.6) * (1 + 0.25 * wild), lean.x, wild];
      }));
      gl.uniform2fv(air.at("uGlow"), rite.flames.flatMap(({ size: s, lit, out }) => [Math.min(2.1, s.x ** 0.8), lit ? 0 : Math.exp(-out * 1.3)]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const smoking = rite.flames.map((f, i) => ({ f, i })).filter(({ f }) => !f.lit && f.out < 4.2);
      if (smoking.length) {
        gl.useProgram(smoke.program);
        gl.uniform2f(smoke.at("uPage"), width, height);
        gl.uniform1f(smoke.at("uUnit"), group.unit);
        gl.uniform1f(smoke.at("uTime"), time);
        gl.uniform1f(smoke.at("uThreads"), THREADS);
        gl.uniform1f(smoke.at("uTall"), group.air);
        gl.uniform1f(smoke.at("uSteps"), STEPS);
        gl.uniform1f(smoke.at("uDense"), 0.1 * (dpr < 1.5 ? 0.6 : 1));
        for (const { f, i } of smoking) {
          gl.uniform2f(smoke.at("uFrom"), group.wicks[i].x, group.wicks[i].y);
          gl.uniform1f(smoke.at("uAge"), f.out);
          gl.uniform1f(smoke.at("uSeed"), i + 1);
          gl.drawArraysInstanced(gl.LINE_STRIP, 0, STEPS + 1, THREADS);
        }
      }
      let n = 0;
      for (const p of rite.plumes) {
        if (p.shown < 0.01 || n >= PLUMES) continue;
        const x = group.x + p.x * group.unit, y = group.y - p.y * group.unit;
        const warm = rite.flames.reduce((sum, f, i) => sum + f.size.x / (1 + (Math.hypot(x - group.wicks[i].x, y - group.wicks[i].y) / group.unit / 0.16) ** 2), 0);
        data.set([x, y, p.size * group.unit, p.look, p.yaw, p.pitch, p.roll, p.curl, p.shown, Math.min(1, warm * 0.7)], n++ * EACH);
      }
      if (!n) return;
      gl.useProgram(down.program);
      gl.bindVertexArray(birds);
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * EACH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, painted);
      gl.uniform1i(down.at("uLook"), 0);
      gl.uniform2f(down.at("uPage"), width, height);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 22, n);
    },
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const p of all) gl.deleteProgram(p.program);
      for (const t of [...baked, painted]) gl.deleteTexture(t);
      gl.deleteBuffer(places);
      gl.deleteFramebuffer(frame);
      for (const v of [empty, birds]) gl.deleteVertexArray(v);
    },
  };
}
