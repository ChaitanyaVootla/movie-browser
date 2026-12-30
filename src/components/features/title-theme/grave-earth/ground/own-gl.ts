/** A surface prop's own textures and passes on the surface's WebGL context (kit/surface has none). Shared by the three grounds: grave-earth, living-sand, stick-lines. */
import { heroOf } from "../../kit";
import { runSurface, type SurfaceSpec } from "../../kit/surface/run-surface";
import surface from "../../kit/surface/surface.module.css";

export interface OwnGl {
  gl: WebGL2RenderingContext;
  /** The surface's own program: `uniform sampler2D` of the material are set here once. */
  program: WebGLProgram;
  /** Device px per css px of the canvas. */
  ratio(areaWidth: number): number;
}

/** Free units: the kit uses 0 to 5. */
export const FIRST_UNIT = 6;

/** Runs a surface whose `play` may ask for its context. `make` gets a function that is only right inside `play`. */
export function runGround(layer: HTMLElement, make: (own: () => OwnGl | null) => SurfaceSpec): () => void {
  let spec: SurfaceSpec | null = null;
  const own = (): OwnGl | null => {
    const home = spec?.over ? layer : heroOf(layer)?.section;
    const canvas = home?.querySelector<HTMLCanvasElement>(`canvas.${surface.canvas}`);
    // The context exists already: this only hands it out.
    const gl = canvas?.getContext("webgl2");
    const program = gl?.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null | undefined;
    return canvas && gl && program ? { gl, program, ratio: (w) => canvas.width / Math.max(1, w) } : null;
  };
  spec = make(own);
  return runSurface(layer, spec);
}

/** Compiles one pair; null (with the log in development) when it does not. */
export function programOf(gl: WebGL2RenderingContext, vertex: string, fragment: string, name: string): WebGLProgram | null {
  const program = gl.createProgram();
  const shaders = [gl.createShader(gl.VERTEX_SHADER), gl.createShader(gl.FRAGMENT_SHADER)];
  shaders.forEach((s, i) => {
    if (!s) return;
    gl.shaderSource(s, [vertex, fragment][i]);
    gl.compileShader(s);
    gl.attachShader(program, s);
  });
  gl.linkProgram(program);
  const fine = gl.getProgramParameter(program, gl.LINK_STATUS) === true;
  if (!fine && process.env.NODE_ENV !== "production") console.warn(`[${name}] shader:`, shaders.map((s) => s && gl.getShaderInfoLog(s)).join("\n"), gl.getProgramInfoLog(program));
  shaders.forEach((s) => s && gl.deleteShader(s));
  if (fine) return program;
  gl.deleteProgram(program);
  return null;
}

/** Runs own passes and leaves the context as the surface's renderer expects it. */
export function aside<T>(own: OwnGl, run: () => T): T {
  const { gl, program } = own;
  const out = run();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(null);
  gl.useProgram(program);
  return out;
}

/** Gives a texture of ours to the material under `name`. */
export function give(own: OwnGl, name: string, unit: number, texture: WebGLTexture): void {
  const { gl, program } = own;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, name), unit);
}
