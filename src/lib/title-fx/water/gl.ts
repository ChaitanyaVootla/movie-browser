/**
 * Small WebGL2 helpers shared by the water effects (caustics, rain on glass):
 * program compilation, a frame loop that respects the page (fps cap, off
 * screen, hidden tab, reduced motion), and context release.
 * Framework-free; the React wrappers live in components/features/title-fx/water.
 */

export type Rgb3 = [number, number, number];

/** A "r g b" CSS variable (0-255 each) read from the element's computed style. */
export function cssRgb(el: Element, name: string, fallback: Rgb3): Rgb3 {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const parts = raw.split(/[\s,/]+/).filter(Boolean).map(Number);
  return parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))
    ? [parts[0], parts[1], parts[2]]
    : fallback;
}

export function getGl2(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  try {
    return canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
  } catch (error: unknown) {
    void error;
    return null;
  }
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("createShader failed");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(sh) ?? "";
    gl.deleteShader(sh);
    throw new Error(`shader compile failed: ${log}`);
  }
  return sh;
}

export function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram();
  if (!p) throw new Error("createProgram failed");
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = gl.getProgramInfoLog(p) ?? "";
    gl.deleteProgram(p);
    throw new Error(`program link failed: ${log}`);
  }
  return p;
}

/** Uniform locations by name, looked up once. */
export function uniforms<K extends string>(
  gl: WebGL2RenderingContext,
  p: WebGLProgram,
  names: readonly K[],
): Record<K, WebGLUniformLocation | null> {
  const out = {} as Record<K, WebGLUniformLocation | null>;
  for (const n of names) out[n] = gl.getUniformLocation(p, n);
  return out;
}

/** A full-screen triangle (attribute 0), as a VAO. */
export function fullscreenTriangle(gl: WebGL2RenderingContext): { vao: WebGLVertexArrayObject; buf: WebGLBuffer } {
  const vao = gl.createVertexArray();
  const buf = gl.createBuffer();
  if (!vao || !buf) throw new Error("buffer alloc failed");
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, buf };
}

export const FULLSCREEN_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/** Lose the context explicitly so the browser frees it now, not at GC. */
export function releaseGl(gl: WebGL2RenderingContext): void {
  try {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch (error: unknown) {
    void error;
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface FrameLoop {
  /** Draw one frame now even when paused (after a resize, a texture load). */
  poke(): void;
  stop(): void;
}

/**
 * Runs `frame(t, dt)` (seconds) at most `fps` times a second, only while the
 * canvas is on screen and the tab is visible. Under reduced motion it draws
 * only when poked (one still frame).
 */
export function startFrameLoop(
  canvas: HTMLCanvasElement,
  fps: number,
  frame: (t: number, dt: number) => void,
  opts: { still: boolean; startTime?: number },
): FrameLoop {
  const minStep = 1000 / fps - 2;
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let t = opts.startTime ?? 0;
  let stopped = false;

  const tick = (now: number) => {
    raf = 0;
    if (stopped) return;
    if (!last) last = now;
    const elapsed = now - last;
    if (elapsed >= minStep) {
      const dt = Math.min(0.1, elapsed / 1000);
      last = now;
      t += dt;
      frame(t, dt);
    }
    schedule();
  };
  const schedule = () => {
    if (stopped || raf || opts.still || !onScreen || document.hidden) return;
    raf = requestAnimationFrame(tick);
  };
  const pause = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const io = new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      if (onScreen) schedule();
      else pause();
    },
    { rootMargin: "64px" },
  );
  io.observe(canvas);
  const onVis = () => (document.hidden ? pause() : schedule());
  document.addEventListener("visibilitychange", onVis);
  schedule();

  return {
    poke() {
      if (stopped) return;
      if (opts.still || !raf) frame(t, 0);
    },
    stop() {
      stopped = true;
      pause();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}

/** Deterministic PRNG (mulberry32) so a title's water looks the same each visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
