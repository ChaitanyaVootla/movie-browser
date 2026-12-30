/** The picture's GPU side: a WebGL2 canvas that lies on the backdrop, set up in small steps so the page never waits for it. */
import { createRng, rasterMask, type Shape } from "../kit";
import { LANE_COUNT } from "./picture-light";
import { CAR, FIRE_BOX, SIZE, VERTEX, type Ribbons } from "./picture-map";
import { FLOW_FRAG, PICTURE_FRAG, RIBBON_FRAG, RIBBON_VERT, SPARK_FRAG, SPARK_STEPS, SPARK_VERT } from "./picture-shaders";
import { MAX_SPARKS, SPARK } from "./picture-sparks";

const UNIT = { uNoise: 0, uPhoto: 1, uMask: 2, uField: 3 } as const;
const FULL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
/** The flow's own size: 2.5 picture pixels a cell. */
const FIELD = [320, 144] as const;
const TILE = 128;

type Value = number | readonly number[] | Float32Array;

export interface FlowStep {
  dt: number;
  time: number;
  fire: number;
  kick: number;
  wind: readonly [number, number, number, number];
  roll: readonly [number, number, number, number];
}

export interface PictureFrame {
  crop: readonly [number, number, number, number];
  /** Slowed time, the clock, the fire, the flash. */
  now: readonly [number, number, number, number];
  /** Open sky, wet road, held charge. */
  sky: readonly [number, number, number, number];
  /** Two lights running along the curves: x, y, strength. */
  glow: Float32Array;
  /** Per lane: head and power of its pulse, head and power of the surge. */
  lanes: Float32Array;
  /** Charge, clock, the two tails. */
  gather: readonly [number, number, number, number];
  ribbons: boolean;
  sparks: Float32Array;
  sparkCount: number;
}

export interface PictureStage {
  readonly ready: boolean;
  readonly lost: boolean;
  flow: (s: FlowStep) => void;
  draw: (f: PictureFrame) => void;
  dispose: () => void;
}

/** Four soft noises in one tile that repeats without a seam. */
function noiseTile(): Uint8Array {
  const out = new Uint8Array(TILE * TILE * 4);
  const rng = createRng(88);
  const sum = new Float32Array(TILE * TILE);
  for (let ch = 0; ch < 4; ch++) {
    sum.fill(0);
    for (const [cells, weight] of [[8, 0.62], [16, 0.27], [32, 0.11]] as const) {
      const grid = Float32Array.from({ length: cells * cells }, () => rng());
      const at = Array.from({ length: TILE }, (_, i) => {
        const g = (i / TILE) * cells;
        const k = Math.floor(g);
        const f = g - k;
        return [k % cells, (k + 1) % cells, f * f * f * (f * (f * 6 - 15) + 10)] as const;
      });
      for (let y = 0; y < TILE; y++) {
        const [y0, y1, fy] = at[y];
        for (let x = 0; x < TILE; x++) {
          const [x0, x1, fx] = at[x];
          const a = grid[y0 * cells + x0] * (1 - fx) + grid[y0 * cells + x1] * fx;
          const b = grid[y1 * cells + x0] * (1 - fx) + grid[y1 * cells + x1] * fx;
          sum[y * TILE + x] += weight * (a * (1 - fy) + b * fy);
        }
      }
    }
    for (let i = 0; i < sum.length; i++) out[i * 4 + ch] = 255 * Math.min(1, Math.max(0, 0.5 + (sum[i] - 0.5) * 1.7));
  }
  return out;
}

/** The lanes as filled outlines, 8 picture pixels to each side. */
function laneShapes(r: Ribbons): Shape[] {
  const sides = new Map<number, { left: [number, number][]; right: [number, number][] }>();
  for (let i = 0; i < r.count; i++) {
    const [x, y, side, , lane] = r.vertices.subarray(i * VERTEX, i * VERTEX + VERTEX);
    const s = sides.get(lane) ?? { left: [], right: [] };
    sides.set(lane, s);
    (side < 0 ? s.left : s.right).push([x, y]);
  }
  return [...sides.values()].map(({ left, right }) => {
    const n = Math.min(left.length, right.length);
    const pull = (a: [number, number], b: [number, number]): [number, number] => {
      const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return [cx + (a[0] - cx) * 0.3, cy + (a[1] - cy) * 0.3];
    };
    return [...left.slice(0, n).map((p, i) => pull(p, right[i])), ...right.slice(0, n).map((p, i) => pull(p, left[i])).reverse()];
  });
}

export function createPictureStage(canvas: HTMLCanvasElement, photo: ImageBitmap | HTMLImageElement, ribbons: Ribbons): PictureStage | null {
  const context = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!context) return null;
  const gl = context;
  // Asked before compiling: a question to the GPU process waits for the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  let lost = false;
  let ready = false;
  let timer = 0;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  function link(fragment: string, vertex = FULL, attributes: readonly string[] = []) {
    const handle = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, src]) => {
      const s = gl.createShader(type);
      if (s) {
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(handle, s);
      }
      return s;
    });
    attributes.forEach((name, i) => gl.bindAttribLocation(handle, i, name));
    gl.linkProgram(handle);
    const where = new Map<string, { at: WebGLUniformLocation; type: number }>();
    return {
      linked(): boolean {
        if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
          if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`flux picture: ${gl.getProgramInfoLog(handle)} ${shaders.map((s) => s && gl.getShaderInfoLog(s)).join(" ")}`);
          lost = true;
          return false;
        }
        const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
        gl.useProgram(handle);
        for (let i = 0; i < n; i++) {
          const info = gl.getActiveUniform(handle, i);
          const at = info && gl.getUniformLocation(handle, info.name);
          if (!info || !at) continue;
          const name = info.name.replace("[0]", "");
          where.set(name, { at, type: info.type });
          if (name in UNIT) gl.uniform1i(at, UNIT[name as keyof typeof UNIT]);
          if (name === "uBox") gl.uniform4fv(at, FIRE_BOX);
          if (name === "uSize") gl.uniform2fv(at, FIELD);
        }
        return true;
      },
      use(values: Record<string, Value>): void {
        gl.useProgram(handle);
        for (const name in values) {
          const u = where.get(name);
          const v = values[name];
          if (!u) continue;
          if (typeof v === "number") gl.uniform1f(u.at, v);
          else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
          else gl.uniform4fv(u.at, v);
        }
      },
    };
  }
  const programs = {
    flow: link(FLOW_FRAG),
    picture: link(PICTURE_FRAG),
    ribbon: link(RIBBON_FRAG, RIBBON_VERT, ["aA", "aB"]),
    spark: link(SPARK_FRAG, SPARK_VERT, ["aA", "aB", "aC"]),
  };

  function texture(unit: number, mips: boolean, wrap: number = gl.CLAMP_TO_EDGE): WebGLTexture {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  const blank = gl.createVertexArray();
  const fields: { texture: WebGLTexture; frame: WebGLFramebuffer }[] = [];
  let front = 0;
  let lanes: WebGLVertexArrayObject | null = null;
  let swarm: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer } | null = null;

  const triangle = () => {
    gl.bindVertexArray(blank);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  function flow(s: FlowStep): void {
    if (lost || fields.length < 2) return;
    const to = fields[1 - front];
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.viewport(0, 0, FIELD[0], FIELD[1]);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0 + UNIT.uField);
    gl.bindTexture(gl.TEXTURE_2D, fields[front].texture);
    programs.flow.use({ uStep: [s.dt, s.time, s.fire, s.kick], uWind: s.wind, uRoll: s.roll });
    triangle();
    gl.bindTexture(gl.TEXTURE_2D, to.texture);
    front = 1 - front;
  }

  function draw(f: PictureFrame): void {
    if (lost || !lanes || !swarm || canvas.width < 2) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    programs.picture.use({ uCrop: f.crop, uRes: [canvas.width, canvas.height], uNow: f.now, uSky: f.sky, uGlow: f.glow });
    triangle();
    if (!f.ribbons && f.sparkCount < 1) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (f.ribbons) {
      gl.bindVertexArray(lanes);
      programs.ribbon.use({ uCrop: f.crop, uLane: f.lanes, uGather: f.gather });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, ribbons.count);
    }
    if (f.sparkCount > 0) {
      gl.bindVertexArray(swarm.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, swarm.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.sparks, 0, f.sparkCount * SPARK);
      programs.spark.use({ uCrop: f.crop, uPx: ((f.crop[2] - f.crop[0]) * SIZE.width) / canvas.width });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SPARK_STEPS + 1) * 2, f.sparkCount);
    }
  }

  const attribute = (at: number, size: number, stride: number, offset: number, each: number) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(at, each);
  };

  // One thing at a time, each in a task of its own; a program's first draw costs a moment, so that happens here too.
  const steps: (() => void)[] = [
    () => {
      texture(UNIT.uNoise, true, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile());
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    () => {
      texture(UNIT.uPhoto, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, photo);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    () => {
      const [w, h] = [640, 360];
      const mask = rasterMask(w, h, SIZE, [{ shapes: CAR }, { shapes: laneShapes(ribbons) }]);
      texture(UNIT.uMask, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mask ? w : 1, mask ? h : 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask ? new Uint8Array(mask.buffer) : new Uint8Array(4));
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    () => {
      for (let i = 0; i < 2; i++) {
        const t = texture(UNIT.uField, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, FIELD[0], FIELD[1], 0, gl.RGBA, gl.HALF_FLOAT, null);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        fields.push({ texture: t, frame });
      }
      lanes = gl.createVertexArray();
      gl.bindVertexArray(lanes);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, ribbons.vertices, gl.STATIC_DRAW);
      attribute(0, 4, VERTEX, 0, 0);
      attribute(1, 2, VERTEX, 4, 0);
      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, MAX_SPARKS * SPARK * 4, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 3; i++) attribute(i, 4, SPARK, i * 4, 1);
      swarm = { vao, buffer };
    },
    () => {
      for (let i = 0; i < 40; i++) flow({ dt: 1 / 30, time: i / 30, fire: 1, kick: 0, wind: [0, 0, 0, 0], roll: [0, 0, 1, 0] });
    },
    () =>
      draw({
        crop: [0, 0, 1, 1], now: [0, 0, 1, 0], sky: [0, 0, 0, 0], glow: new Float32Array(8), lanes: new Float32Array(LANE_COUNT * 4),
        gather: [0, 0, 100, 100], ribbons: true, sparks: new Float32Array(SPARK), sparkCount: 1,
      }),
  ];
  const all = Object.values(programs);
  const waiting = new Set(all);
  timer = window.setTimeout(function next() {
    if (lost) return;
    if (steps.length > 2) {
      steps.shift()?.();
      timer = window.setTimeout(next, 0);
      return;
    }
    for (const p of waiting) if (p.linked()) waiting.delete(p);
    if (waiting.size) {
      timer = window.setTimeout(next, 60);
      return;
    }
    steps.shift()?.();
    if (steps.length) timer = window.setTimeout(next, 30);
    else ready = true;
  }, 0);

  return {
    get ready() {
      return ready && !lost;
    },
    get lost() {
      return lost;
    },
    flow,
    draw,
    dispose() {
      lost = true;
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      // The canvas goes with the prop: free the context now.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
