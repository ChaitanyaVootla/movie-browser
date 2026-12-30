/**
 * WebGL2 with several passes and textures on one canvas (the kit's `createGlProp` is one shader without
 * textures). Same rule as the kit: programs link off the main thread, nothing asks for a status before it is done.
 */
export type Uniform = number | readonly number[];
export interface Pass {
  /** Makes the pass current and sets its uniforms. Lengths 2, 3; multiples of 4 = vec4 (array). A name starting with "s" is a texture unit. */
  use: (uniforms: Record<string, Uniform>) => void;
}
export interface Stage {
  gl: WebGL2RenderingContext;
  pass: (vert: string, frag: string) => Pass;
  /** An RGBA texture from a picture or canvas (premultiplied), or an empty one to render into. */
  texture: (source: TexImageSource | null, width: number, height: number, mips?: boolean) => WebGLTexture | null;
  bind: (unit: number, texture: WebGLTexture | null) => void;
  /** Draws the current pass over the whole of `target` (null = the canvas). */
  fill: (target: WebGLTexture | null, width: number, height: number) => void;
  /** Calls back once, when every pass made so far is linked. Not called when one failed or the context is lost. */
  whenReady: (then: () => void) => void;
  readonly lost: boolean;
  dispose: () => void;
}
/** One triangle over the whole target. */
export const FILL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export function createStage(canvas: HTMLCanvasElement): Stage | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs: { program: WebGLProgram; fs: WebGLShader; ok: boolean }[] = [];
  const garbage: (() => void)[] = [];
  let lost = false;
  let poll = 0;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const pass = (vert: string, frag: string): Pass => {
    const program = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const).map(([type, src]) => {
      const s = gl.createShader(type);
      if (!s || !program) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      garbage.push(() => gl.deleteShader(s));
      return s;
    });
    const fs = shaders[1];
    if (!program || !shaders[0] || !fs) {
      lost = true;
      return { use: () => undefined };
    }
    gl.linkProgram(program);
    garbage.push(() => gl.deleteProgram(program));
    programs.push({ program, fs, ok: false });
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      use: (uniforms) => {
        gl.useProgram(program);
        for (const name in uniforms) {
          if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
          const l = where.get(name);
          if (!l) continue;
          const v = uniforms[name];
          if (typeof v === "number") {
            if (name.startsWith("s")) gl.uniform1i(l, v);
            else gl.uniform1f(l, v);
          } else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
          else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
          else gl.uniform4fv(l, v);
        }
      },
    };
  };

  const texture = (source: TexImageSource | null, width: number, height: number, mips = false) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (mips && source) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    garbage.push(() => gl.deleteTexture(t));
    return t;
  };
  let frame: WebGLFramebuffer | null = null;

  return {
    gl,
    pass,
    texture,
    bind: (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    fill: (target, width, height) => {
      if (target) {
        frame ??= gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      }
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (target) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    whenReady: (then) => {
      const check = () => {
        if (lost) return;
        for (const p of programs) {
          if (p.ok) continue;
          if (parallel && !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR)) {
            poll = window.setTimeout(check, 60);
            return;
          }
          if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`hot-dense shader: ${gl.getShaderInfoLog(p.fs) || gl.getProgramInfoLog(p.program)}`);
            lost = true;
            return;
          }
          p.ok = true;
        }
        then();
      };
      poll = window.setTimeout(check, 60);
    },
    get lost() {
      return lost;
    },
    dispose: () => {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      if (frame) gl.deleteFramebuffer(frame);
      garbage.forEach((f) => f());
      // Not loseContext(): React strict mode mounts twice on the same canvas.
    },
  };
}
