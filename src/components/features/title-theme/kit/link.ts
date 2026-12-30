/**
 * Opening a title without stopping the page. Three things did it on Windows:
 * asking for a WebGL context while the page's first picture is still being
 * drawn, asking for a link status before the compiler was done (the page waits
 * for both answers), and painting sprites on GPU canvases (each new kind of
 * gradient, shadow or blend compiles a shader first, and the page's own frames
 * wait in line).
 */

/** `getContext("2d", PAINTED_ONCE)`: for a canvas painted once and then only shown or drawn from. Not for one repainted every frame. */
export const PAINTED_ONCE: CanvasRenderingContext2DSettings = { willReadFrequently: true };

/** A prop that arrives after the page fades in over it (to whatever its own opacity is). */
export function fadeIn(layer: HTMLElement): void {
  layer.animate?.([{ opacity: 0, offset: 0 }], { duration: 420, easing: "ease-out" });
}

/** Calls back once the page draws its frames on time again (or after 2 s of them). Returns how to call it off. */
export function whenPainted(done: () => void): () => void {
  let [first, last, smooth] = [0, 0, 0];
  let frame = requestAnimationFrame(function look(now) {
    first ||= now;
    smooth = last && now - last < 45 ? smooth + 1 : 0;
    last = now;
    if (smooth >= 3 || now - first > 2000) done();
    else frame = requestAnimationFrame(look);
  });
  return () => cancelAnimationFrame(frame);
}

/**
 * Gets a WebGL2 context once the page is painted, compiles the shader pairs in
 * the background and calls `start` with the linked programs, in order; what
 * `start` returns is its teardown. It never runs without WebGL2, when a shader
 * fails or when the context is lost. The function returned here ends all of it
 * and deletes the programs.
 */
export function whenLinked(
  canvas: HTMLCanvasElement,
  attributes: WebGLContextAttributes,
  pairs: readonly (readonly [vertex: string, fragment: string])[],
  name: string,
  start: (gl: WebGL2RenderingContext, ...programs: WebGLProgram[]) => () => void,
): () => void {
  let stop = () => {};
  let timer = 0;
  const cancel = whenPainted(() => {
    const gl = canvas.getContext("webgl2", attributes);
    if (!gl) return;
    // Asked before compiling: a question to the GPU process waits for the work already sent.
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const shaders: WebGLShader[] = [];
    const programs: WebGLProgram[] = [];
    for (const pair of pairs) {
      const program = gl.createProgram();
      programs.push(program);
      pair.forEach((source, i) => {
        const shader = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
        if (!shader) return;
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
    }
    const free = () => {
      // Not loseContext(): React strict mode mounts twice on the same canvas.
      programs.forEach((p) => gl.deleteProgram(p));
      shaders.forEach((s) => gl.deleteShader(s));
    };
    stop = free;
    const check = () => {
      if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
        timer = window.setTimeout(check, 60);
        return;
      }
      if (programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
        const end = start(gl, ...programs);
        stop = () => {
          end();
          free();
        };
      } else if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
        console.warn(`[${name}] shader:`, [...shaders.map((s) => gl.getShaderInfoLog(s)), ...programs.map((p) => gl.getProgramInfoLog(p))].filter(Boolean).join("\n"));
      }
    };
    timer = window.setTimeout(check, 60);
  });
  return () => {
    cancel();
    window.clearTimeout(timer);
    stop();
  };
}
