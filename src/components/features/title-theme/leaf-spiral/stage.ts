/** Leaf spiral: puts leaves, light and wind lines on one WebGL2 canvas. */
import { sizeGlCanvas } from "../kit";
import { whenLinked } from "../kit/link";
import { RUNNER, type WindScene } from "./layout";
import { CORE_FRAG, CORE_VERT, LEAF_FRAG, LEAF_VERT, LINE_FRAG, LINE_VERT } from "./shaders";
import { LEAF_FLOATS, strokesOf, type Stroke, type Wind } from "./wind";

/** Along the leaf (the first two are its stalk) and across it. */
const ALONG = [-0.2, -0.01, 0.02, 0.07, 0.14, 0.24, 0.35, 0.47, 0.6, 0.72, 0.83, 0.92, 1];
const ACROSS = [-1, -0.5, 0, 0.5, 1];

function leafMesh(): { points: Float32Array; order: Uint16Array } {
  const points = ALONG.flatMap((u) => ACROSS.flatMap((v) => [u, v]));
  const order: number[] = [];
  const n = ACROSS.length;
  for (let i = 0; i < ALONG.length - 1; i++) for (let k = 0; k < n - 1; k++) order.push(i * n + k, i * n + k + 1, (i + 1) * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k);
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** Two rows of points per line, five numbers each; joined into one strip by doubled ends. */
export function ribbon(strokes: readonly Stroke[], out: Float32Array): number {
  let at = 0;
  const put = (x: number, y: number, z: number, side: number, a: number) => {
    if (at + 5 > out.length) return;
    out.set([x, y, z, side, a], at);
    at += 5;
  };
  for (const { points, width, alpha } of strokes) {
    const last = points.length - 1;
    points.forEach((p, k) => {
      const [a, b] = [points[Math.max(0, k - 1)], points[Math.min(last, k + 1)]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dy) || 1;
      const w = width * Math.sin(Math.PI * Math.pow(k / last, 0.7)) + 0.35;
      const fade = alpha * Math.min(1, 4 * Math.min(k, last - k) / last);
      const [x, y] = [(-dy / l) * w, (dx / l) * w];
      if (k === 0) put(p[0] + x, p[1] + y, p[2], 1, 0);
      put(p[0] + x, p[1] + y, p[2], 1, fade);
      put(p[0] - x, p[1] - y, p[2], -1, fade);
      if (k === last) put(p[0] - x, p[1] - y, p[2], -1, 0);
    });
  }
  return at / 5;
}

function runnerMask(s: WindScene): HTMLCanvasElement {
  const el = document.createElement("canvas");
  [el.width, el.height] = [Math.ceil(s.width), Math.ceil(s.height)];
  const c = el.getContext("2d");
  if (!c) return el;
  c.fillRect(0, 0, el.width, el.height);
  c.fillStyle = "#fff";
  for (const shape of RUNNER) {
    c.beginPath();
    shape.forEach((p) => c.lineTo(s.picture.left + p.x * s.picture.width, s.picture.top + p.y * s.picture.height));
    c.fill();
  }
  return el;
}

export interface Stage {
  resize: (s: WindScene, dpr: number) => void;
  draw: (w: Wind) => void;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement, ready: () => void): Stage {
  let scene: WindScene | null = null;
  let px = 1;
  let paint: ((w: Wind) => void) | null = null;
  let newScene = true;
  const stop = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true, powerPreference: "low-power" }, [[LEAF_VERT, LEAF_FRAG], [CORE_VERT, CORE_FRAG], [LINE_VERT, LINE_FRAG]], "leaf-spiral", (gl, leaf, core, line) => {
    const mesh = leafMesh();
    const data = new Float32Array(260 * LEAF_FLOATS);
    const lines = new Float32Array(5 * 54 * 48);
    const buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    const arrays = [gl.createVertexArray(), gl.createVertexArray(), gl.createVertexArray()];
    const mask = gl.createTexture();
    gl.bindVertexArray(arrays[0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.order, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    const instances = (first: number) => [1, 2, 3].forEach((i) => gl.vertexAttribPointer(i, 4, gl.FLOAT, false, LEAF_FLOATS * 4, first * LEAF_FLOATS * 4 + (i - 1) * 16));
    [1, 2, 3].forEach((i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    });
    gl.bindVertexArray(arrays[1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[3]);
    gl.bufferData(gl.ARRAY_BUFFER, lines.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const at = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name);
    const calm = new Float32Array(32);
    paint = (w) => {
      if (!scene) return;
      const s = scene;
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (newScene) {
        newScene = false;
        gl.bindTexture(gl.TEXTURE_2D, mask);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, runnerMask(s));
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        calm.fill(-9999);
        s.calm.slice(0, 8).forEach((r, i) => calm.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], i * 4));
        for (let i = s.calm.length; i < 8; i++) calm.set([-9999, -9999, 0, 0], i * 4);
        for (const p of [leaf, core, line]) {
          gl.useProgram(p);
          gl.uniform2f(at(p, "uSize"), s.width, s.height);
          gl.uniform1f(at(p, "uPx"), px);
          gl.uniform4fv(at(p, "uCalm"), calm);
        }
      }
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const n = w.leaves.length;
      const behind = w.write(data);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      const some = (first: number, count: number) => {
        if (count < 1) return;
        gl.useProgram(leaf);
        gl.uniform2f(at(leaf, "uC"), w.c.x, w.c.y);
        gl.uniform1f(at(leaf, "uLight"), w.light);
        gl.uniform1f(at(leaf, "uR"), s.r);
        gl.bindVertexArray(arrays[0]);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
        instances(first);
        gl.drawElementsInstanced(gl.TRIANGLES, mesh.order.length, gl.UNSIGNED_SHORT, 0, count);
      };
      some(0, behind);
      gl.depthMask(false);
      gl.useProgram(core);
      gl.uniform1f(at(core, "uPhase"), w.phase);
      gl.uniform1f(at(core, "uTight"), w.tight);
      gl.bindVertexArray(arrays[2]);
      const light = (x: number, y: number, r: number, bright: number) => {
        gl.uniform3f(at(core, "uBall"), x, y, r);
        gl.uniform1f(at(core, "uLight"), bright);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      light(w.c.x, w.c.y, s.r * (0.98 - 0.12 * w.tight), w.light);
      for (const v of w.whirls) light(v.x, v.y, v.r * 0.85 * Math.min(1, v.age * 5), 1.1 * Math.min(1, (v.life - v.age) * 4));
      gl.depthMask(true);
      some(behind, n - behind);
      gl.depthMask(false);
      const count = ribbon(strokesOf(w), lines);
      gl.useProgram(line);
      gl.uniform2f(at(line, "uC"), w.c.x, w.c.y);
      gl.bindVertexArray(arrays[1]);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[3]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lines, 0, count * 5);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      gl.bindVertexArray(null);
    };
    ready();
    return () => {
      paint = null;
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      gl.deleteTexture(mask);
    };
  });
  return {
    resize(s, dpr) {
      scene = s;
      px = sizeGlCanvas(canvas, s.width, s.height, dpr, 1_900_000);
      newScene = true;
    },
    draw: (w) => paint?.(w),
    dispose: stop,
  };
}
